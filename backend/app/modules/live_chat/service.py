from __future__ import annotations

import asyncio
import json
import re
from datetime import datetime, timezone
from pathlib import Path
from typing import Any
from urllib.parse import urlsplit
from uuid import uuid4

from fastapi import HTTPException, UploadFile, status
from sqlalchemy import desc, func
from sqlalchemy.orm import Session

from app.core.config import settings
from app.core.security import sign_chat_attachment_url
from app.core.utils import safe_json_loads as _safe_json_loads
from app.core.ws_manager import ws_manager
from app.models.auth import User
from app.models.live_chat import ChatMessage, ChatRoom, ChatRoomMember
from app.modules.live_chat import bot_service

DEFAULT_CHANNELS: tuple[dict[str, str], ...] = (
    {
        "room_key": "general",
        "name": "General",
        "description": "Company-wide updates and team conversation.",
        "room_type": "channel",
    },
    {
        "room_key": "operations",
        "name": "Operations",
        "description": "Warehouse, inventory, and store coordination.",
        "room_type": "channel",
    },
    {
        "room_key": "procurement-desk",
        "name": "Procurement",
        "description": "RFQs, supplier quotes, and purchase order reviews.",
        "room_type": "channel",
    },
    {
        "room_key": "sales-pos",
        "name": "Sales & Support",
        "description": "POS registers, customer orders, and quick support.",
        "room_type": "support",
    },
)

UPLOAD_ROOT = Path(__file__).resolve().parents[3] / "uploads" / "chat"
MAX_ATTACHMENT_BYTES = 5 * 1024 * 1024  # 5 MB
MAX_MESSAGE_LENGTH = 4000
MAX_ATTACHMENTS_PER_MESSAGE = 5
MAX_MENTIONS_PER_MESSAGE = 25

# Strict allowlists — explicitly excludes SVG, HTML, JS, and executables to eliminate Stored XSS
ALLOWED_IMAGE_MIMES: dict[str, set[str]] = {
    "image/png": {".png"},
    "image/jpeg": {".jpg", ".jpeg"},
    "image/webp": {".webp"},
    "image/gif": {".gif"},
}

ALLOWED_DOC_MIMES: dict[str, set[str]] = {
    "application/pdf": {".pdf"},
    "text/plain": {".txt", ".log", ".md"},
    "text/csv": {".csv"},
    "application/csv": {".csv"},
    "application/json": {".json"},
    "application/vnd.ms-excel": {".xls"},
    "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet": {".xlsx"},
    "application/msword": {".doc"},
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document": {".docx"},
    "application/zip": {".zip"},
}

SAFE_INLINE_IMAGE_EXTS = {".png", ".jpg", ".jpeg", ".webp", ".gif"}

# Strip dangerous C0 control chars (except \t, \n) and Unicode BiDi override spoofing chars
_UNSAFE_TEXT_RE = re.compile(r"[\x00-\x08\x0b\x0c\x0e-\x1f\x7f\u202a-\u202e\u2066-\u2069]")


def _sanitize_text(value: str, *, max_length: int) -> str:
    cleaned = _UNSAFE_TEXT_RE.sub("", value or "").strip()
    if len(cleaned) > max_length:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Text exceeds maximum length of {max_length} characters.",
        )
    return cleaned


def _verify_magic_bytes(mime_type: str, content: bytes) -> bool:
    if mime_type == "image/png":
        return content.startswith(b"\x89PNG\r\n\x1a\n")
    if mime_type == "image/jpeg":
        return content.startswith(b"\xff\xd8\xff")
    if mime_type == "image/gif":
        return content.startswith((b"GIF87a", b"GIF89a"))
    if mime_type == "image/webp":
        return len(content) >= 12 and content[:4] == b"RIFF" and content[8:12] == b"WEBP"
    if mime_type == "application/pdf":
        return content.startswith(b"%PDF-")
    if mime_type in (
        "application/zip",
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    ):
        return content.startswith((b"PK\x03\x04", b"PK\x05\x06"))
    if mime_type in ("text/plain", "text/csv", "application/csv", "application/json"):
        # Reject binary NUL bytes disguised as text
        return b"\x00" not in content[:4096]
    return True


def _iso(dt: datetime | None) -> str | None:
    if not dt:
        return None
    if dt.tzinfo is None:
        return dt.replace(tzinfo=timezone.utc).isoformat()
    return dt.isoformat()


def _slugify(value: str) -> str:
    slug = re.sub(r"[^a-z0-9]+", "-", value.strip().lower()).strip("-")
    return slug[:60] or f"room-{uuid4().hex[:6]}"


def _serialize_user(user: User, company_no: int) -> dict[str, Any]:
    return {
        "user_no": user.user_no,
        "full_name": user.full_name,
        "email": user.email,
        "role": user.role,
        "avatar_url": user.avatar_url,
        "presence": "online"
        if user.role == bot_service.BOT_ROLE
        else ws_manager.get_user_presence(company_no, user.user_no),
    }


def _sign_attachments_for_response(company_no: int, attachments: list[dict[str, Any]]) -> list[dict[str, Any]]:
    prefix = f"{settings.API_V1_PREFIX}/chat/attachments/{int(company_no)}/"
    signed: list[dict[str, Any]] = []
    for att in attachments:
        if not isinstance(att, dict):
            continue
        raw_url = str(att.get("url") or "")
        path_only = urlsplit(raw_url).path
        if not path_only.startswith(prefix):
            continue
        stored_name = path_only[len(prefix) :]
        if "/" in stored_name or ".." in stored_name or not stored_name:
            continue
        signed.append(
            {
                **att,
                "url": sign_chat_attachment_url(company_no, stored_name),
            }
        )
    return signed


def _validate_and_normalize_attachments(
    company_no: int, raw_attachments: list[dict[str, Any]] | None
) -> list[dict[str, Any]]:
    if not raw_attachments:
        return []
    if len(raw_attachments) > MAX_ATTACHMENTS_PER_MESSAGE:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Maximum {MAX_ATTACHMENTS_PER_MESSAGE} attachments per message.",
        )

    prefix = f"{settings.API_V1_PREFIX}/chat/attachments/{int(company_no)}/"
    normalized: list[dict[str, Any]] = []
    for item in raw_attachments:
        if not isinstance(item, dict):
            continue
        path_only = urlsplit(str(item.get("url") or "")).path
        if not path_only.startswith(prefix):
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Invalid or cross-tenant attachment reference.",
            )
        stored_name = path_only[len(prefix) :]
        # Verify file actually exists in this company's upload directory
        file_path = resolve_attachment_file(company_no, stored_name)
        mime_type = str(item.get("mime_type") or "application/octet-stream").lower()
        ext = file_path.suffix.lower()
        normalized.append(
            {
                "id": str(item.get("id") or stored_name.split("_", 1)[0])[:80],
                "name": _sanitize_text(str(item.get("name") or file_path.name), max_length=200),
                "mime_type": mime_type[:120],
                "size": int(file_path.stat().st_size),
                "url": path_only,
                "is_image": mime_type in ALLOWED_IMAGE_MIMES and ext in SAFE_INLINE_IMAGE_EXTS,
            }
        )
    return normalized


def ensure_default_channels(db: Session, user: User) -> None:
    company_no = int(user.company_no)
    existing_rooms = (
        db.query(ChatRoom)
        .filter(ChatRoom.company_no == company_no, ChatRoom.is_active == 1)
        .all()
    )
    existing_by_key = {r.room_key: r for r in existing_rooms}
    created_any = False

    for spec in DEFAULT_CHANNELS:
        room = existing_by_key.get(spec["room_key"])
        if not room:
            room = ChatRoom(
                room_key=spec["room_key"],
                name=spec["name"],
                description=spec["description"],
                room_type=spec["room_type"],
                is_private=0,
                company_no=company_no,
                created_by=user.user_no,
                last_message_at=datetime.now(timezone.utc).replace(tzinfo=None),
            )
            db.add(room)
            db.flush()
            existing_by_key[room.room_key] = room
            created_any = True

            db.add(
                ChatMessage(
                    room_no=room.room_no,
                    sender_user_no=user.user_no,
                    body=f"Welcome to #{room.name}. Start the conversation with your team.",
                    message_type="system",
                    company_no=company_no,
                    created_by=user.user_no,
                )
            )

    public_rooms = (
        db.query(ChatRoom)
        .filter(
            ChatRoom.company_no == company_no,
            ChatRoom.is_active == 1,
            ChatRoom.is_private == 0,
            ChatRoom.room_type != "direct",
        )
        .all()
    )
    existing_memberships = {
        m.room_no
        for m in db.query(ChatRoomMember)
        .filter(
            ChatRoomMember.company_no == company_no,
            ChatRoomMember.user_no == user.user_no,
            ChatRoomMember.is_active == 1,
        )
        .all()
    }

    joined_any = False
    for pub in public_rooms:
        if pub.room_no not in existing_memberships:
            db.add(
                ChatRoomMember(
                    room_no=pub.room_no,
                    user_no=user.user_no,
                    member_role="owner" if pub.created_by == user.user_no else "member",
                    company_no=company_no,
                    created_by=user.user_no,
                )
            )
            joined_any = True

    if created_any or joined_any:
        db.commit()

    bot = bot_service.ensure_bot_user(db, company_no)
    bot_service.ensure_bot_direct_room(db, user, bot)
    db.commit()


def list_company_users(db: Session, company_no: int) -> list[dict[str, Any]]:
    users = (
        db.query(User)
        .filter(User.company_no == int(company_no), User.is_active == 1)
        .order_by(User.full_name.asc())
        .all()
    )
    return [_serialize_user(u, int(company_no)) for u in users]


def _get_accessible_room(db: Session, user: User, room_no: int) -> tuple[ChatRoom, ChatRoomMember]:
    room = (
        db.query(ChatRoom)
        .filter(
            ChatRoom.room_no == int(room_no),
            ChatRoom.company_no == int(user.company_no),
            ChatRoom.is_active == 1,
        )
        .first()
    )
    if not room:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Chat room not found.")

    membership = (
        db.query(ChatRoomMember)
        .filter(
            ChatRoomMember.room_no == room.room_no,
            ChatRoomMember.user_no == user.user_no,
            ChatRoomMember.is_active == 1,
        )
        .first()
    )

    if not membership:
        if room.is_private == 0 and room.room_type != "direct":
            membership = ChatRoomMember(
                room_no=room.room_no,
                user_no=user.user_no,
                member_role="member",
                company_no=int(user.company_no),
                created_by=user.user_no,
            )
            db.add(membership)
            db.commit()
            db.refresh(membership)
        else:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="You do not have access to this private conversation.",
            )

    return room, membership


def _require_channel_manage_permission(user: User, room: ChatRoom, membership: ChatRoomMember) -> None:
    if not room.is_private:
        return
    is_company_admin = (user.role or "").lower() == "admin"
    is_room_manager = (membership.member_role or "").lower() in ("owner", "admin")
    if not (is_company_admin or is_room_manager):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Only channel owners or workspace admins can manage this private channel.",
        )


def get_room_recipient_user_nos(db: Session, room: ChatRoom) -> set[int] | None:
    if room.is_private == 0 and room.room_type != "direct":
        return None
    rows = (
        db.query(ChatRoomMember.user_no)
        .filter(ChatRoomMember.room_no == room.room_no, ChatRoomMember.is_active == 1)
        .all()
    )
    return {int(r[0]) for r in rows}


def _serialize_room(
    db: Session,
    room: ChatRoom,
    current_user: User,
    membership: ChatRoomMember,
    users_by_no: dict[int, User],
) -> dict[str, Any]:
    company_no = int(current_user.company_no)
    member_rows = (
        db.query(ChatRoomMember)
        .filter(ChatRoomMember.room_no == room.room_no, ChatRoomMember.is_active == 1)
        .all()
    )
    members_serialized = []
    for m in member_rows:
        u = users_by_no.get(m.user_no)
        if not u:
            continue
        members_serialized.append(
            {
                **_serialize_user(u, company_no),
                "member_role": m.member_role,
                "last_read_message_no": m.last_read_message_no,
            }
        )

    last_msg = (
        db.query(ChatMessage)
        .filter(ChatMessage.room_no == room.room_no, ChatMessage.is_active == 1)
        .order_by(desc(ChatMessage.message_no))
        .first()
    )

    last_read = membership.last_read_message_no or 0
    unread_count = (
        db.query(func.count(ChatMessage.message_no))
        .filter(
            ChatMessage.room_no == room.room_no,
            ChatMessage.is_active == 1,
            ChatMessage.is_deleted == 0,
            ChatMessage.message_no > last_read,
            ChatMessage.sender_user_no != current_user.user_no,
        )
        .scalar()
        or 0
    )

    pinned_count = (
        db.query(func.count(ChatMessage.message_no))
        .filter(
            ChatMessage.room_no == room.room_no,
            ChatMessage.is_active == 1,
            ChatMessage.is_deleted == 0,
            ChatMessage.is_pinned == 1,
        )
        .scalar()
        or 0
    )

    dm_peer = None
    display_name = room.name
    if room.room_type == "direct":
        other_members = [m for m in members_serialized if m["user_no"] != current_user.user_no]
        if other_members:
            dm_peer = other_members[0]
            display_name = dm_peer["full_name"]
        else:
            dm_peer = _serialize_user(current_user, company_no)
            display_name = f"{current_user.full_name} (Saved Notes)"

    last_preview = None
    if last_msg:
        sender = users_by_no.get(last_msg.sender_user_no)
        preview_body = "Message deleted" if last_msg.is_deleted else last_msg.body
        if not preview_body and last_msg.attachments_json:
            preview_body = "Sent an attachment"
        last_preview = {
            "message_no": last_msg.message_no,
            "body": preview_body[:140],
            "message_type": last_msg.message_type,
            "sender_user_no": last_msg.sender_user_no,
            "sender_name": sender.full_name if sender else "Unknown",
            "created_at": _iso(last_msg.created_at),
        }

    return {
        "room_no": room.room_no,
        "room_key": room.room_key,
        "name": room.name,
        "display_name": display_name,
        "description": room.description or "",
        "room_type": room.room_type,
        "is_private": bool(room.is_private),
        "is_muted": bool(membership.is_muted),
        "member_role": membership.member_role,
        "last_read_message_no": membership.last_read_message_no,
        "member_count": len(members_serialized),
        "members": members_serialized,
        "dm_peer": dm_peer,
        "unread_count": int(unread_count),
        "pinned_count": int(pinned_count),
        "last_message": last_preview,
        "last_message_at": _iso(room.last_message_at or room.created_at),
        "created_at": _iso(room.created_at),
    }


def list_rooms_for_user(db: Session, user: User) -> list[dict[str, Any]]:
    ensure_default_channels(db, user)
    company_no = int(user.company_no)

    memberships = (
        db.query(ChatRoomMember)
        .filter(
            ChatRoomMember.company_no == company_no,
            ChatRoomMember.user_no == user.user_no,
            ChatRoomMember.is_active == 1,
        )
        .all()
    )
    room_nos = [m.room_no for m in memberships]
    if not room_nos:
        return []

    rooms = (
        db.query(ChatRoom)
        .filter(
            ChatRoom.room_no.in_(room_nos),
            ChatRoom.company_no == company_no,
            ChatRoom.is_active == 1,
        )
        .order_by(desc(ChatRoom.last_message_at), ChatRoom.room_no.asc())
        .all()
    )
    membership_by_room = {m.room_no: m for m in memberships}
    users_by_no = {
        u.user_no: u
        for u in db.query(User).filter(User.company_no == company_no, User.is_active == 1).all()
    }

    return [
        _serialize_room(db, room, user, membership_by_room[room.room_no], users_by_no)
        for room in rooms
    ]


def create_channel(
    db: Session,
    user: User,
    *,
    name: str,
    description: str | None,
    room_type: str,
    is_private: bool,
    member_user_nos: list[int],
) -> tuple[dict[str, Any], set[int] | None]:
    company_no = int(user.company_no)
    clean_name = _sanitize_text(name, max_length=120)
    if len(clean_name) < 2:
        raise HTTPException(status_code=400, detail="Channel name must be at least 2 characters.")
    clean_desc = _sanitize_text(description or "", max_length=300) or None

    base_key = _slugify(clean_name)
    room_key = base_key
    suffix = 1
    while (
        db.query(ChatRoom)
        .filter(ChatRoom.company_no == company_no, ChatRoom.room_key == room_key)
        .first()
    ):
        suffix += 1
        room_key = f"{base_key}-{suffix}"

    now = datetime.now(timezone.utc).replace(tzinfo=None)
    room = ChatRoom(
        room_key=room_key,
        name=clean_name,
        description=clean_desc,
        room_type=room_type,
        is_private=1 if is_private else 0,
        last_message_at=now,
        company_no=company_no,
        created_by=user.user_no,
    )
    db.add(room)
    db.flush()

    member_ids = {int(user.user_no)}
    if is_private:
        valid_users = (
            db.query(User.user_no)
            .filter(
                User.company_no == company_no,
                User.is_active == 1,
                User.user_no.in_(member_user_nos or []),
            )
            .all()
        )
        member_ids.update(int(r[0]) for r in valid_users)
    else:
        all_company_users = (
            db.query(User.user_no)
            .filter(User.company_no == company_no, User.is_active == 1)
            .all()
        )
        member_ids.update(int(r[0]) for r in all_company_users)

    owner_membership: ChatRoomMember | None = None
    for uid in member_ids:
        m = ChatRoomMember(
            room_no=room.room_no,
            user_no=uid,
            member_role="owner" if uid == user.user_no else "member",
            company_no=company_no,
            created_by=user.user_no,
        )
        db.add(m)
        if uid == user.user_no:
            owner_membership = m

    db.add(
        ChatMessage(
            room_no=room.room_no,
            sender_user_no=user.user_no,
            body=f"{user.full_name} created #{room.name}"
            + (f" — {room.description}" if room.description else "."),
            message_type="system",
            company_no=company_no,
            created_by=user.user_no,
        )
    )
    db.commit()
    db.refresh(room)
    assert owner_membership is not None
    db.refresh(owner_membership)

    users_by_no = {
        u.user_no: u
        for u in db.query(User).filter(User.company_no == company_no, User.is_active == 1).all()
    }
    serialized = _serialize_room(db, room, user, owner_membership, users_by_no)
    return serialized, (member_ids if is_private else None)


def get_or_create_direct_room(
    db: Session,
    user: User,
    target_user_no: int,
) -> tuple[dict[str, Any], set[int], bool]:
    company_no = int(user.company_no)
    target = (
        db.query(User)
        .filter(
            User.user_no == int(target_user_no),
            User.company_no == company_no,
            User.is_active == 1,
        )
        .first()
    )
    if not target:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Target user not found.")

    low, high = sorted([int(user.user_no), int(target.user_no)])
    room_key = f"dm-{low}-{high}"

    room = (
        db.query(ChatRoom)
        .filter(
            ChatRoom.company_no == company_no,
            ChatRoom.room_key == room_key,
            ChatRoom.is_active == 1,
        )
        .first()
    )
    created = False
    if not room:
        created = True
        now = datetime.now(timezone.utc).replace(tzinfo=None)
        room = ChatRoom(
            room_key=room_key,
            name=f"{user.full_name} & {target.full_name}"
            if low != high
            else f"{user.full_name} Notes",
            description="Direct conversation",
            room_type="direct",
            is_private=1,
            last_message_at=now,
            company_no=company_no,
            created_by=user.user_no,
        )
        db.add(room)
        db.flush()

        for uid in {low, high}:
            db.add(
                ChatRoomMember(
                    room_no=room.room_no,
                    user_no=uid,
                    member_role="owner",
                    company_no=company_no,
                    created_by=user.user_no,
                )
            )
        db.commit()
        db.refresh(room)

    membership = (
        db.query(ChatRoomMember)
        .filter(
            ChatRoomMember.room_no == room.room_no,
            ChatRoomMember.user_no == user.user_no,
        )
        .first()
    )
    assert membership is not None
    users_by_no = {user.user_no: user, target.user_no: target}
    return _serialize_room(db, room, user, membership, users_by_no), {low, high}, created


def update_room(
    db: Session,
    user: User,
    room_no: int,
    *,
    name: str | None,
    description: str | None,
) -> tuple[dict[str, Any], set[int] | None]:
    room, membership = _get_accessible_room(db, user, room_no)
    if room.room_type == "direct":
        raise HTTPException(status_code=400, detail="Direct conversations cannot be edited.")
    _require_channel_manage_permission(user, room, membership)

    if name is not None:
        clean_name = _sanitize_text(name, max_length=120)
        if len(clean_name) < 2:
            raise HTTPException(status_code=400, detail="Channel name must be at least 2 characters.")
        room.name = clean_name
    if description is not None:
        room.description = _sanitize_text(description, max_length=300) or None
    room.updated_by = user.user_no
    db.commit()
    db.refresh(room)

    users_by_no = {
        u.user_no: u
        for u in db.query(User)
        .filter(User.company_no == int(user.company_no), User.is_active == 1)
        .all()
    }
    return _serialize_room(db, room, user, membership, users_by_no), get_room_recipient_user_nos(
        db, room
    )


def add_room_members(
    db: Session,
    user: User,
    room_no: int,
    user_nos: list[int],
) -> tuple[dict[str, Any], set[int] | None]:
    room, membership = _get_accessible_room(db, user, room_no)
    if room.room_type == "direct":
        raise HTTPException(status_code=400, detail="Cannot add members to a direct conversation.")
    _require_channel_manage_permission(user, room, membership)

    company_no = int(user.company_no)
    valid_users = (
        db.query(User)
        .filter(
            User.company_no == company_no,
            User.is_active == 1,
            User.user_no.in_(user_nos),
        )
        .all()
    )
    existing = {
        m.user_no
        for m in db.query(ChatRoomMember)
        .filter(ChatRoomMember.room_no == room.room_no, ChatRoomMember.is_active == 1)
        .all()
    }
    added_names: list[str] = []
    for u in valid_users:
        if u.user_no not in existing:
            db.add(
                ChatRoomMember(
                    room_no=room.room_no,
                    user_no=u.user_no,
                    member_role="member",
                    company_no=company_no,
                    created_by=user.user_no,
                )
            )
            added_names.append(u.full_name)

    if added_names:
        db.add(
            ChatMessage(
                room_no=room.room_no,
                sender_user_no=user.user_no,
                body=f"{user.full_name} added {', '.join(added_names)} to #{room.name}.",
                message_type="system",
                company_no=company_no,
                created_by=user.user_no,
            )
        )
        db.commit()

    users_by_no = {
        u.user_no: u
        for u in db.query(User).filter(User.company_no == company_no, User.is_active == 1).all()
    }
    return _serialize_room(db, room, user, membership, users_by_no), get_room_recipient_user_nos(
        db, room
    )


def toggle_room_mute(db: Session, user: User, room_no: int) -> dict[str, Any]:
    _, membership = _get_accessible_room(db, user, room_no)
    membership.is_muted = 0 if membership.is_muted else 1
    membership.updated_by = user.user_no
    db.commit()
    return {"room_no": int(room_no), "is_muted": bool(membership.is_muted)}


def _serialize_message(
    msg: ChatMessage,
    users_by_no: dict[int, User],
    reply_map: dict[int, ChatMessage],
    room_members: list[ChatRoomMember],
    company_no: int,
) -> dict[str, Any]:
    sender = users_by_no.get(msg.sender_user_no)
    reactions_raw: dict[str, list[int]] = _safe_json_loads(msg.reactions_json, {})
    reactions_list = [
        {
            "emoji": emoji,
            "count": len(uids),
            "user_nos": uids,
            "users": [
                users_by_no[uid].full_name if uid in users_by_no else f"User #{uid}"
                for uid in uids
            ],
        }
        for emoji, uids in reactions_raw.items()
        if uids
    ]

    reply_preview = None
    if msg.reply_to_message_no and msg.reply_to_message_no in reply_map:
        parent = reply_map[msg.reply_to_message_no]
        parent_sender = users_by_no.get(parent.sender_user_no)
        reply_preview = {
            "message_no": parent.message_no,
            "sender_user_no": parent.sender_user_no,
            "sender_name": parent_sender.full_name if parent_sender else "Unknown",
            "body": "Message deleted" if parent.is_deleted else parent.body[:160],
        }

    read_by = [
        {
            "user_no": m.user_no,
            "full_name": users_by_no[m.user_no].full_name
            if m.user_no in users_by_no
            else f"User #{m.user_no}",
        }
        for m in room_members
        if m.user_no != msg.sender_user_no
        and m.last_read_message_no is not None
        and m.last_read_message_no >= msg.message_no
    ]

    raw_attachments = [] if msg.is_deleted else _safe_json_loads(msg.attachments_json, [])
    signed_attachments = _sign_attachments_for_response(company_no, raw_attachments)

    return {
        "message_no": msg.message_no,
        "room_no": msg.room_no,
        "sender_user_no": msg.sender_user_no,
        "sender": _serialize_user(sender, company_no)
        if sender
        else {
            "user_no": msg.sender_user_no,
            "full_name": "Unknown User",
            "email": "",
            "role": "member",
            "avatar_url": None,
            "presence": "offline",
        },
        "body": "" if msg.is_deleted else msg.body,
        "message_type": msg.message_type,
        "reply_to_message_no": msg.reply_to_message_no,
        "reply_to": reply_preview,
        "is_pinned": bool(msg.is_pinned),
        "is_edited": bool(msg.is_edited),
        "edited_at": _iso(msg.edited_at),
        "is_deleted": bool(msg.is_deleted),
        "attachments": signed_attachments,
        "reactions": [] if msg.is_deleted else reactions_list,
        "mentions": _safe_json_loads(msg.mentions_json, []),
        "read_by": read_by,
        "created_at": _iso(msg.created_at),
    }


def list_messages(
    db: Session,
    user: User,
    room_no: int,
    *,
    before_message_no: int | None = None,
    limit: int = 50,
    search: str | None = None,
    pinned_only: bool = False,
) -> dict[str, Any]:
    room, _ = _get_accessible_room(db, user, room_no)
    company_no = int(user.company_no)

    query = db.query(ChatMessage).filter(
        ChatMessage.room_no == room.room_no,
        ChatMessage.company_no == company_no,
        ChatMessage.is_active == 1,
    )
    if before_message_no:
        query = query.filter(ChatMessage.message_no < int(before_message_no))
    if pinned_only:
        query = query.filter(ChatMessage.is_pinned == 1, ChatMessage.is_deleted == 0)
    if search and search.strip():
        query = query.filter(
            ChatMessage.is_deleted == 0, ChatMessage.body.ilike(f"%{search.strip()}%")
        )

    safe_limit = max(1, min(int(limit), 100))
    rows = query.order_by(desc(ChatMessage.message_no)).limit(safe_limit + 1).all()
    has_more = len(rows) > safe_limit
    rows = rows[:safe_limit]
    rows.reverse()

    reply_ids = {m.reply_to_message_no for m in rows if m.reply_to_message_no}
    reply_map = (
        {
            parent.message_no: parent
            for parent in db.query(ChatMessage)
            .filter(ChatMessage.message_no.in_(reply_ids))
            .all()
        }
        if reply_ids
        else {}
    )

    room_members = (
        db.query(ChatRoomMember)
        .filter(ChatRoomMember.room_no == room.room_no, ChatRoomMember.is_active == 1)
        .all()
    )
    users_by_no = {
        u.user_no: u
        for u in db.query(User).filter(User.company_no == company_no, User.is_active == 1).all()
    }

    return {
        "room_no": room.room_no,
        "has_more": has_more,
        "messages": [
            _serialize_message(m, users_by_no, reply_map, room_members, company_no) for m in rows
        ],
    }


def create_message(
    db: Session,
    user: User,
    room_no: int,
    *,
    body: str,
    message_type: str = "text",
    reply_to_message_no: int | None = None,
    attachments: list[dict[str, Any]] | None = None,
    mentions: list[int] | None = None,
    client_temp_id: str | None = None,
) -> dict[str, Any]:
    room, membership = _get_accessible_room(db, user, room_no)
    company_no = int(user.company_no)

    # Prevent clients from forging system messages
    if message_type not in ("text", "file"):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid message type.",
        )

    cleaned_body = _sanitize_text(body, max_length=MAX_MESSAGE_LENGTH)
    attachments_list = _validate_and_normalize_attachments(company_no, attachments)
    final_type = message_type

    if not cleaned_body and not attachments_list:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Message body or attachment is required.",
        )

    if attachments_list and not cleaned_body:
        final_type = "file"
        cleaned_body = f"Shared {len(attachments_list)} attachment" + (
            "s" if len(attachments_list) > 1 else ""
        )

    if reply_to_message_no:
        parent = (
            db.query(ChatMessage)
            .filter(
                ChatMessage.message_no == int(reply_to_message_no),
                ChatMessage.room_no == room.room_no,
                ChatMessage.is_active == 1,
            )
            .first()
        )
        if not parent:
            reply_to_message_no = None

    company_users = (
        db.query(User).filter(User.company_no == company_no, User.is_active == 1).all()
    )
    users_by_no = {u.user_no: u for u in company_users}
    raw_mentions = (mentions or [])[:MAX_MENTIONS_PER_MESSAGE]
    mention_ids: set[int] = {
        int(uid) for uid in raw_mentions if isinstance(uid, int) and uid in users_by_no
    }
    if cleaned_body and "@" in cleaned_body:
        body_lower = cleaned_body.lower()
        for u in company_users:
            handle = u.email.split("@")[0].lower()
            first_name = u.full_name.split(" ")[0].lower()
            if (f"@{handle}" in body_lower or f"@{first_name}" in body_lower) and (
                u.user_no != user.user_no
            ):
                mention_ids.add(u.user_no)

    now = datetime.now(timezone.utc).replace(tzinfo=None)
    msg = ChatMessage(
        room_no=room.room_no,
        sender_user_no=user.user_no,
        body=cleaned_body,
        message_type=final_type,
        reply_to_message_no=reply_to_message_no,
        attachments_json=json.dumps(attachments_list) if attachments_list else None,
        mentions_json=json.dumps(sorted(mention_ids)[:MAX_MENTIONS_PER_MESSAGE])
        if mention_ids
        else None,
        company_no=company_no,
        created_by=user.user_no,
    )
    db.add(msg)
    db.flush()

    room.last_message_at = now
    membership.last_read_message_no = msg.message_no
    db.commit()
    db.refresh(msg)

    reply_map: dict[int, ChatMessage] = {}
    if msg.reply_to_message_no:
        parent_msg = (
            db.query(ChatMessage).filter(ChatMessage.message_no == msg.reply_to_message_no).first()
        )
        if parent_msg:
            reply_map[parent_msg.message_no] = parent_msg

    room_members = (
        db.query(ChatRoomMember)
        .filter(ChatRoomMember.room_no == room.room_no, ChatRoomMember.is_active == 1)
        .all()
    )
    serialized = _serialize_message(msg, users_by_no, reply_map, room_members, company_no)
    if client_temp_id:
        serialized["client_temp_id"] = client_temp_id

    trigger_bot, _, is_direct_room = bot_service.should_trigger_bot(
        db,
        sender=user,
        room_no=room.room_no,
        body=cleaned_body,
        message_type=final_type,
    )

    return {
        "message": serialized,
        "room_name": room.name,
        "recipient_user_nos": get_room_recipient_user_nos(db, room),
        "mention_ids": sorted(mention_ids),
        "trigger_bot": trigger_bot,
        "is_direct_room": is_direct_room,
    }


def edit_message(db: Session, user: User, message_no: int, body: str) -> dict[str, Any]:
    msg = (
        db.query(ChatMessage)
        .filter(
            ChatMessage.message_no == int(message_no),
            ChatMessage.company_no == int(user.company_no),
            ChatMessage.is_active == 1,
        )
        .first()
    )
    if not msg or msg.is_deleted or msg.message_type == "system":
        raise HTTPException(status_code=404, detail="Message not found.")
    room, _ = _get_accessible_room(db, user, msg.room_no)
    if msg.sender_user_no != user.user_no:
        raise HTTPException(status_code=403, detail="You can only edit your own messages.")

    cleaned = _sanitize_text(body, max_length=MAX_MESSAGE_LENGTH)
    if not cleaned:
        raise HTTPException(status_code=400, detail="Message body cannot be empty.")

    msg.body = cleaned
    msg.is_edited = 1
    msg.edited_at = datetime.now(timezone.utc).replace(tzinfo=None)
    msg.updated_by = user.user_no
    db.commit()
    db.refresh(msg)

    return _build_single_message_event_result(db, user, room, msg)


def delete_message(db: Session, user: User, message_no: int) -> dict[str, Any]:
    msg = (
        db.query(ChatMessage)
        .filter(
            ChatMessage.message_no == int(message_no),
            ChatMessage.company_no == int(user.company_no),
            ChatMessage.is_active == 1,
        )
        .first()
    )
    if not msg:
        raise HTTPException(status_code=404, detail="Message not found.")
    room, _ = _get_accessible_room(db, user, msg.room_no)
    if msg.sender_user_no != user.user_no and (user.role or "").lower() != "admin":
        raise HTTPException(
            status_code=403, detail="Only the sender or an admin can delete this message."
        )

    msg.is_deleted = 1
    msg.is_pinned = 0
    msg.body = ""
    msg.attachments_json = None
    msg.reactions_json = None
    msg.updated_by = user.user_no
    db.commit()
    db.refresh(msg)

    return _build_single_message_event_result(db, user, room, msg)


def toggle_reaction(db: Session, user: User, message_no: int, emoji: str) -> dict[str, Any]:
    msg = (
        db.query(ChatMessage)
        .filter(
            ChatMessage.message_no == int(message_no),
            ChatMessage.company_no == int(user.company_no),
            ChatMessage.is_active == 1,
            ChatMessage.is_deleted == 0,
        )
        .first()
    )
    if not msg:
        raise HTTPException(status_code=404, detail="Message not found.")
    room, _ = _get_accessible_room(db, user, msg.room_no)

    cleaned_emoji = _sanitize_text(emoji, max_length=16)
    if not cleaned_emoji:
        raise HTTPException(status_code=400, detail="Invalid emoji reaction.")

    reactions: dict[str, list[int]] = _safe_json_loads(msg.reactions_json, {})
    current = list(reactions.get(cleaned_emoji, []))
    if user.user_no in current:
        current.remove(user.user_no)
    else:
        current.append(user.user_no)

    if current:
        reactions[cleaned_emoji] = current
    else:
        reactions.pop(cleaned_emoji, None)

    msg.reactions_json = json.dumps(reactions) if reactions else None
    msg.updated_by = user.user_no
    db.commit()
    db.refresh(msg)

    return _build_single_message_event_result(db, user, room, msg)


def toggle_pin(db: Session, user: User, message_no: int) -> dict[str, Any]:
    msg = (
        db.query(ChatMessage)
        .filter(
            ChatMessage.message_no == int(message_no),
            ChatMessage.company_no == int(user.company_no),
            ChatMessage.is_active == 1,
            ChatMessage.is_deleted == 0,
        )
        .first()
    )
    if not msg:
        raise HTTPException(status_code=404, detail="Message not found.")
    room, _ = _get_accessible_room(db, user, msg.room_no)

    msg.is_pinned = 0 if msg.is_pinned else 1
    msg.updated_by = user.user_no
    db.commit()
    db.refresh(msg)

    return _build_single_message_event_result(db, user, room, msg)


def mark_room_read(
    db: Session,
    user: User,
    room_no: int,
    last_read_message_no: int | None = None,
) -> dict[str, Any]:
    room, membership = _get_accessible_room(db, user, room_no)
    target_no = last_read_message_no
    if not target_no:
        target_no = (
            db.query(func.max(ChatMessage.message_no))
            .filter(ChatMessage.room_no == room.room_no, ChatMessage.is_active == 1)
            .scalar()
        )
    if target_no and (
        membership.last_read_message_no is None or int(target_no) > membership.last_read_message_no
    ):
        membership.last_read_message_no = int(target_no)
        membership.updated_by = user.user_no
        db.commit()

    return {
        "room_no": room.room_no,
        "user_no": user.user_no,
        "full_name": user.full_name,
        "last_read_message_no": membership.last_read_message_no,
        "recipient_user_nos": get_room_recipient_user_nos(db, room),
    }


def search_messages_across_rooms(
    db: Session,
    user: User,
    query_str: str,
    limit: int = 30,
) -> list[dict[str, Any]]:
    term = _sanitize_text(query_str, max_length=120)
    if len(term) < 2:
        return []
    company_no = int(user.company_no)

    accessible_room_nos = [
        r[0]
        for r in db.query(ChatRoomMember.room_no)
        .filter(
            ChatRoomMember.company_no == company_no,
            ChatRoomMember.user_no == user.user_no,
            ChatRoomMember.is_active == 1,
        )
        .all()
    ]
    if not accessible_room_nos:
        return []

    rows = (
        db.query(ChatMessage, ChatRoom)
        .join(ChatRoom, ChatRoom.room_no == ChatMessage.room_no)
        .filter(
            ChatMessage.room_no.in_(accessible_room_nos),
            ChatMessage.company_no == company_no,
            ChatMessage.is_active == 1,
            ChatMessage.is_deleted == 0,
            ChatMessage.body.ilike(f"%{term}%"),
        )
        .order_by(desc(ChatMessage.message_no))
        .limit(max(1, min(limit, 50)))
        .all()
    )
    users_by_no = {
        u.user_no: u
        for u in db.query(User).filter(User.company_no == company_no, User.is_active == 1).all()
    }

    return [
        {
            "message_no": msg.message_no,
            "room_no": room.room_no,
            "room_name": room.name,
            "room_type": room.room_type,
            "sender_user_no": msg.sender_user_no,
            "sender_name": users_by_no[msg.sender_user_no].full_name
            if msg.sender_user_no in users_by_no
            else "Unknown",
            "body": msg.body,
            "created_at": _iso(msg.created_at),
        }
        for msg, room in rows
    ]


def _build_single_message_event_result(
    db: Session,
    user: User,
    room: ChatRoom,
    msg: ChatMessage,
) -> dict[str, Any]:
    company_no = int(user.company_no)
    reply_map: dict[int, ChatMessage] = {}
    if msg.reply_to_message_no:
        parent = (
            db.query(ChatMessage).filter(ChatMessage.message_no == msg.reply_to_message_no).first()
        )
        if parent:
            reply_map[parent.message_no] = parent
    room_members = (
        db.query(ChatRoomMember)
        .filter(ChatRoomMember.room_no == room.room_no, ChatRoomMember.is_active == 1)
        .all()
    )
    users_by_no = {
        u.user_no: u
        for u in db.query(User).filter(User.company_no == company_no, User.is_active == 1).all()
    }
    return {
        "message": _serialize_message(msg, users_by_no, reply_map, room_members, company_no),
        "recipient_user_nos": get_room_recipient_user_nos(db, room),
    }


async def save_chat_attachment(company_no: int, upload: UploadFile) -> dict[str, Any]:
    original_name = _sanitize_text(Path(upload.filename or "attachment.bin").name, max_length=200)
    ext = Path(original_name).suffix.lower()
    mime_type = (upload.content_type or "application/octet-stream").split(";")[0].strip().lower()

    allowed_exts = ALLOWED_IMAGE_MIMES.get(mime_type) or ALLOWED_DOC_MIMES.get(mime_type)
    if not allowed_exts or ext not in allowed_exts:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Unsupported or mismatched file type. Allowed: PNG, JPG, WEBP, GIF, PDF, CSV, Excel, Word, TXT, JSON, ZIP.",
        )

    # Read up to MAX_ATTACHMENT_BYTES + 1 to enforce cap without buffering huge payloads
    content = await upload.read(MAX_ATTACHMENT_BYTES + 1)
    if len(content) > MAX_ATTACHMENT_BYTES:
        raise HTTPException(
            status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
            detail="Attachment exceeds the 5 MB size limit.",
        )
    if len(content) == 0:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Uploaded file is empty.",
        )

    if not _verify_magic_bytes(mime_type, content):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="File content does not match the declared file type.",
        )

    safe_stem = re.sub(r"[^a-zA-Z0-9_-]+", "_", Path(original_name).stem)[:80] or "file"
    attachment_id = uuid4().hex[:16]
    stored_name = f"{attachment_id}_{safe_stem}{ext}"
    target_dir = (UPLOAD_ROOT / str(int(company_no))).resolve()
    target_dir.mkdir(parents=True, exist_ok=True)
    target_path = (target_dir / stored_name).resolve()
    if target_path.parent != target_dir:
        raise HTTPException(status_code=400, detail="Invalid attachment path.")
    target_path.write_bytes(content)

    return {
        "id": attachment_id,
        "name": original_name,
        "mime_type": mime_type,
        "size": len(content),
        "url": sign_chat_attachment_url(company_no, stored_name),
        "is_image": mime_type in ALLOWED_IMAGE_MIMES,
    }


def resolve_attachment_file(company_no: int, stored_name: str) -> Path:
    safe_basename = Path(stored_name).name
    if safe_basename != stored_name or ".." in stored_name or "/" in stored_name or "\\" in stored_name:
        raise HTTPException(status_code=400, detail="Invalid attachment path.")
    company_dir = (UPLOAD_ROOT / str(int(company_no))).resolve()
    file_path = (company_dir / safe_basename).resolve()
    if file_path.parent != company_dir or not file_path.exists() or not file_path.is_file():
        raise HTTPException(status_code=404, detail="Attachment not found.")
    return file_path


def is_safe_inline_image(file_path: Path) -> bool:
    return file_path.suffix.lower() in SAFE_INLINE_IMAGE_EXTS


def get_room_recipients_for_user(db: Session, user: User, room_no: int) -> set[int] | None:
    room, _ = _get_accessible_room(db, user, room_no)
    return get_room_recipient_user_nos(db, room)


async def dispatch_created_message_events(user: User, result: dict[str, Any]) -> None:
    company_no = int(user.company_no)
    message = result["message"]
    recipients = result["recipient_user_nos"]
    room_name = result.get("room_name", "chat")

    await ws_manager.broadcast_chat_event(
        company_no=company_no,
        event_type="chat:message",
        data=message,
        recipient_user_nos=recipients,
    )

    for mentioned_uid in result.get("mention_ids", []):
        if mentioned_uid == user.user_no:
            continue
        await ws_manager.publish_notification(
            company_no=company_no,
            title=f"{user.full_name} mentioned you in #{room_name}",
            message=message["body"][:200] or "Sent an attachment",
            category="chat_mention",
            severity="info",
            href=f"/chat?room={message['room_no']}",
            target_user_no=mentioned_uid,
            actor_email=user.email,
            metadata={"room_no": message["room_no"], "message_no": message["message_no"]},
        )

    if result.get("trigger_bot"):
        asyncio.create_task(
            bot_service.handle_bot_reply_async(
                company_no=company_no,
                room_no=message["room_no"],
                trigger_user_no=user.user_no,
                trigger_message_no=message["message_no"],
                trigger_body=message["body"],
                is_direct_room=bool(result.get("is_direct_room")),
                recipient_user_nos=recipients,
            )
        )
