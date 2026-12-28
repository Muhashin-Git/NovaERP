from __future__ import annotations

from fastapi import APIRouter, Depends, File, HTTPException, Query, Request, UploadFile, status
from fastapi.responses import FileResponse
from sqlalchemy.orm import Session

from app.api.deps import get_current_user
from app.core.database import get_db
from app.core.rate_limit import rate_limiter, token_revocation_store
from app.core.security import decode_token, verify_chat_attachment_signature
from app.core.ws_manager import ws_manager
from app.models.auth import User
from app.modules.live_chat import service
from app.modules.live_chat.schemas import (
    AddRoomMembersRequest,
    CreateMessageRequest,
    CreateRoomRequest,
    DirectRoomRequest,
    EditMessageRequest,
    MarkRoomReadRequest,
    ToggleReactionRequest,
    UpdateRoomRequest,
)

router = APIRouter(prefix="/chat", tags=["Live Chat"])


@router.get("/bootstrap")
def bootstrap_chat(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    rooms = service.list_rooms_for_user(db, current_user)
    users = service.list_company_users(db, current_user.company_no)
    ws_stats = ws_manager.get_company_stats(current_user.company_no)
    total_unread = sum(r["unread_count"] for r in rooms if not r["is_muted"])
    return {
        "rooms": rooms,
        "users": users,
        "online_users": ws_stats["online_users"],
        "online_user_list": ws_stats["online_user_list"],
        "total_unread": total_unread,
    }


@router.get("/rooms")
def get_rooms(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return {"rooms": service.list_rooms_for_user(db, current_user)}


@router.post("/rooms", status_code=status.HTTP_201_CREATED)
async def create_room(
    body: CreateRoomRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    rate_limiter.check(f"chat:create_room:{current_user.user_no}", max_requests=10, window_seconds=300)
    room, recipients = service.create_channel(
        db,
        current_user,
        name=body.name,
        description=body.description,
        room_type=body.room_type,
        is_private=body.is_private,
        member_user_nos=body.member_user_nos,
    )
    await ws_manager.broadcast_chat_event(
        company_no=current_user.company_no,
        event_type="chat:room_created",
        data=room,
        recipient_user_nos=recipients,
    )
    return room


@router.post("/rooms/direct")
async def create_or_get_direct_room(
    body: DirectRoomRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    rate_limiter.check(f"chat:direct:{current_user.user_no}", max_requests=20, window_seconds=300)
    room, recipients, created = service.get_or_create_direct_room(
        db, current_user, body.target_user_no
    )
    if created:
        await ws_manager.broadcast_chat_event(
            company_no=current_user.company_no,
            event_type="chat:room_created",
            data=room,
            recipient_user_nos=recipients,
        )
    return room


@router.patch("/rooms/{room_no}")
async def update_room(
    room_no: int,
    body: UpdateRoomRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    room, recipients = service.update_room(
        db,
        current_user,
        room_no,
        name=body.name,
        description=body.description,
    )
    await ws_manager.broadcast_chat_event(
        company_no=current_user.company_no,
        event_type="chat:room_updated",
        data=room,
        recipient_user_nos=recipients,
    )
    return room


@router.post("/rooms/{room_no}/members")
async def add_members(
    room_no: int,
    body: AddRoomMembersRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    room, recipients = service.add_room_members(db, current_user, room_no, body.user_nos)
    await ws_manager.broadcast_chat_event(
        company_no=current_user.company_no,
        event_type="chat:room_updated",
        data=room,
        recipient_user_nos=recipients,
    )
    return room


@router.post("/rooms/{room_no}/mute")
def toggle_mute(
    room_no: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return service.toggle_room_mute(db, current_user, room_no)


@router.get("/rooms/{room_no}/messages")
def get_messages(
    room_no: int,
    before: int | None = Query(default=None),
    limit: int = Query(default=50, ge=1, le=100),
    search: str | None = Query(default=None),
    pinned: bool = Query(default=False),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return service.list_messages(
        db,
        current_user,
        room_no,
        before_message_no=before,
        limit=limit,
        search=search,
        pinned_only=pinned,
    )


@router.post("/rooms/{room_no}/messages", status_code=status.HTTP_201_CREATED)
async def send_message(
    room_no: int,
    body: CreateMessageRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    rate_limiter.check(f"chat:send:{current_user.user_no}", max_requests=30, window_seconds=30)
    result = service.create_message(
        db,
        current_user,
        room_no,
        body=body.body,
        message_type=body.message_type,
        reply_to_message_no=body.reply_to_message_no,
        attachments=[a.model_dump() for a in body.attachments],
        mentions=body.mentions,
        client_temp_id=body.client_temp_id,
    )
    await service.dispatch_created_message_events(current_user, result)
    return result["message"]


@router.post("/rooms/{room_no}/read")
async def mark_read(
    room_no: int,
    body: MarkRoomReadRequest | None = None,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    receipt = service.mark_room_read(
        db,
        current_user,
        room_no,
        last_read_message_no=body.last_read_message_no if body else None,
    )
    await ws_manager.broadcast_chat_event(
        company_no=current_user.company_no,
        event_type="chat:read_receipt",
        data={
            "room_no": receipt["room_no"],
            "user_no": receipt["user_no"],
            "full_name": receipt["full_name"],
            "last_read_message_no": receipt["last_read_message_no"],
        },
        recipient_user_nos=receipt["recipient_user_nos"],
    )
    return {
        "room_no": receipt["room_no"],
        "last_read_message_no": receipt["last_read_message_no"],
    }


@router.patch("/messages/{message_no}")
async def edit_message(
    message_no: int,
    body: EditMessageRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    rate_limiter.check(f"chat:mutate:{current_user.user_no}", max_requests=30, window_seconds=30)
    result = service.edit_message(db, current_user, message_no, body.body)
    await ws_manager.broadcast_chat_event(
        company_no=current_user.company_no,
        event_type="chat:message_updated",
        data=result["message"],
        recipient_user_nos=result["recipient_user_nos"],
    )
    return result["message"]


@router.delete("/messages/{message_no}")
async def delete_message(
    message_no: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    rate_limiter.check(f"chat:mutate:{current_user.user_no}", max_requests=30, window_seconds=30)
    result = service.delete_message(db, current_user, message_no)
    await ws_manager.broadcast_chat_event(
        company_no=current_user.company_no,
        event_type="chat:message_deleted",
        data=result["message"],
        recipient_user_nos=result["recipient_user_nos"],
    )
    return result["message"]


@router.post("/messages/{message_no}/reactions")
async def react_message(
    message_no: int,
    body: ToggleReactionRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    rate_limiter.check(f"chat:mutate:{current_user.user_no}", max_requests=40, window_seconds=30)
    result = service.toggle_reaction(db, current_user, message_no, body.emoji)
    await ws_manager.broadcast_chat_event(
        company_no=current_user.company_no,
        event_type="chat:message_updated",
        data=result["message"],
        recipient_user_nos=result["recipient_user_nos"],
    )
    return result["message"]


@router.post("/messages/{message_no}/pin")
async def pin_message(
    message_no: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    rate_limiter.check(f"chat:mutate:{current_user.user_no}", max_requests=20, window_seconds=30)
    result = service.toggle_pin(db, current_user, message_no)
    await ws_manager.broadcast_chat_event(
        company_no=current_user.company_no,
        event_type="chat:message_updated",
        data=result["message"],
        recipient_user_nos=result["recipient_user_nos"],
    )
    return result["message"]


@router.get("/search")
def search_messages(
    q: str = Query(..., min_length=2, max_length=120),
    limit: int = Query(default=30, ge=1, le=50),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    rate_limiter.check(f"chat:search:{current_user.user_no}", max_requests=30, window_seconds=60)
    return {"results": service.search_messages_across_rooms(db, current_user, q, limit=limit)}


@router.post("/attachments", status_code=status.HTTP_201_CREATED)
async def upload_attachment(
    file: UploadFile = File(...),
    current_user: User = Depends(get_current_user),
):
    rate_limiter.check(f"chat:upload:{current_user.user_no}", max_requests=15, window_seconds=300)
    return await service.save_chat_attachment(current_user.company_no, file)


@router.get("/attachments/{company_no}/{stored_name}")
def download_attachment(
    company_no: int,
    stored_name: str,
    request: Request,
    exp: int | None = Query(default=None),
    sig: str | None = Query(default=None),
    db: Session = Depends(get_db),
):
    """Serves uploaded chat files using short-lived HMAC signed URLs or Bearer headers (no JWTs in URLs)."""
    authorized = verify_chat_attachment_signature(company_no, stored_name, exp, sig)

    if not authorized:
        auth_header = request.headers.get("authorization", "")
        if auth_header.lower().startswith("bearer "):
            raw_token = auth_header[7:].strip()
            payload = decode_token(raw_token)
            if (
                payload
                and payload.get("type") == "access"
                and not token_revocation_store.is_revoked(payload.get("jti"))
            ):
                user = (
                    db.query(User)
                    .filter(
                        User.user_no == payload.get("uid"),
                        User.company_no == int(company_no),
                        User.is_active == 1,
                    )
                    .first()
                )
                authorized = user is not None

    if not authorized:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Unauthorized.")

    path = service.resolve_attachment_file(company_no, stored_name)
    safe_inline = service.is_safe_inline_image(path)
    disposition = (
        f'inline; filename="{path.name}"' if safe_inline else f'attachment; filename="{path.name}"'
    )

    return FileResponse(
        path,
        headers={
            "Content-Security-Policy": "default-src 'none'; sandbox",
            "X-Content-Type-Options": "nosniff",
            "Content-Disposition": disposition,
            "Cache-Control": "private, max-age=300",
        },
    )
