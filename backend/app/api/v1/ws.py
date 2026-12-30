from __future__ import annotations

import asyncio
import json
import time
from datetime import datetime, timezone
from typing import Any, Literal

from fastapi import APIRouter, Depends, HTTPException, Query, WebSocket, WebSocketDisconnect, status
from pydantic import BaseModel, Field

from app.api.deps import get_current_user, get_token_payload
from app.core.config import settings
from app.core.database import SessionLocal
from app.core.rate_limit import rate_limiter, token_revocation_store, ws_ticket_store
from app.core.security import decode_token
from app.core.ws_manager import ws_manager
from app.models.auth import User
from app.modules.live_chat import service as chat_service

router = APIRouter(prefix="/ws", tags=["Realtime WebSocket"])


class BroadcastNotificationRequest(BaseModel):
    title: str = Field(..., min_length=1, max_length=140)
    message: str = Field(..., min_length=1, max_length=500)
    category: str = Field(default="system", max_length=40)
    severity: Literal["info", "success", "warning", "error"] = "info"
    href: str = Field(default="/dashboard", max_length=240)
    target_user_no: int | None = None
    metadata: dict[str, Any] = Field(default_factory=dict)


def _is_origin_allowed(origin: str | None) -> bool:
    if not origin:
        # Non-browser clients (e.g. automated tests / CLI) do not send an Origin header
        return True
    cleaned = origin.strip().rstrip("/")
    return cleaned in settings.cors_origins


def _load_active_user(user_no: int, company_no: int | None = None) -> User | None:
    db = SessionLocal()
    try:
        query = db.query(User).filter(User.user_no == int(user_no), User.is_active == 1)
        if company_no is not None:
            query = query.filter(User.company_no == int(company_no))
        user = query.first()
        if user:
            db.expunge(user)
        return user
    finally:
        db.close()


def _authenticate_ws_connection(
    *,
    ticket: str | None,
    auth_header: str,
) -> tuple[User, str, float] | None:
    # 1. Preferred browser path: single-use short-lived ticket (no JWT in URL)
    if ticket:
        consumed = ws_ticket_store.consume(ticket)
        if not consumed:
            return None
        if token_revocation_store.is_revoked(consumed.jti):
            return None
        if consumed.token_exp and consumed.token_exp < time.time():
            return None
        user = _load_active_user(consumed.user_no, consumed.company_no)
        if not user:
            return None
        return user, consumed.jti, consumed.token_exp

    # 2. Non-browser API client path: Authorization Bearer header
    if auth_header.lower().startswith("bearer "):
        raw_token = auth_header[7:].strip()
        payload = decode_token(raw_token)
        if not payload or payload.get("type") != "access":
            return None
        jti = str(payload.get("jti") or "")
        if token_revocation_store.is_revoked(jti):
            return None
        uid = payload.get("uid")
        if not uid:
            return None
        user = _load_active_user(int(uid))
        if not user:
            return None
        return user, jti, float(payload.get("exp") or 0.0)

    return None


def _run_chat_db(fn, *args, **kwargs):
    db = SessionLocal()
    try:
        return fn(db, *args, **kwargs)
    finally:
        db.close()


async def _handle_chat_ws_frame(websocket: WebSocket, user: User, msg: dict[str, Any]) -> None:
    msg_type = msg.get("type")
    try:
        if msg_type == "chat:presence_status":
            rate_limiter.check(f"ws:presence:{user.user_no}", max_requests=20, window_seconds=30)
            desired = str(msg.get("status", "online"))
            await ws_manager.set_user_status(user.company_no, user.user_no, desired)
            return

        if msg_type == "chat:typing":
            rate_limiter.check(f"ws:typing:{user.user_no}", max_requests=25, window_seconds=10)
            room_no = msg.get("room_no")
            if not isinstance(room_no, int):
                return
            is_typing = bool(msg.get("is_typing", True))
            recipients = await asyncio.to_thread(
                _run_chat_db, chat_service.get_room_recipients_for_user, user, room_no
            )
            await ws_manager.broadcast_chat_event(
                company_no=user.company_no,
                event_type="chat:typing",
                data={
                    "room_no": room_no,
                    "user_no": user.user_no,
                    "full_name": user.full_name,
                    "is_typing": is_typing,
                },
                recipient_user_nos=recipients,
                exclude_user_no=user.user_no,
            )
            return

        if msg_type == "chat:send":
            rate_limiter.check(f"ws:send:{user.user_no}", max_requests=30, window_seconds=30)
            room_no = msg.get("room_no")
            if not isinstance(room_no, int):
                return
            result = await asyncio.to_thread(
                _run_chat_db,
                chat_service.create_message,
                user,
                room_no,
                body=str(msg.get("body") or ""),
                message_type=str(msg.get("message_type") or "text"),
                reply_to_message_no=msg.get("reply_to_message_no")
                if isinstance(msg.get("reply_to_message_no"), int)
                else None,
                attachments=msg.get("attachments") if isinstance(msg.get("attachments"), list) else [],
                mentions=msg.get("mentions") if isinstance(msg.get("mentions"), list) else [],
                client_temp_id=str(msg.get("client_temp_id"))[:80]
                if msg.get("client_temp_id")
                else None,
            )
            await chat_service.dispatch_created_message_events(user, result)
            return

        if msg_type == "chat:read":
            rate_limiter.check(f"ws:read:{user.user_no}", max_requests=40, window_seconds=30)
            room_no = msg.get("room_no")
            if not isinstance(room_no, int):
                return
            last_read = (
                msg.get("last_read_message_no")
                if isinstance(msg.get("last_read_message_no"), int)
                else None
            )
            receipt = await asyncio.to_thread(
                _run_chat_db, chat_service.mark_room_read, user, room_no, last_read
            )
            await ws_manager.broadcast_chat_event(
                company_no=user.company_no,
                event_type="chat:read_receipt",
                data={
                    "room_no": receipt["room_no"],
                    "user_no": receipt["user_no"],
                    "full_name": receipt["full_name"],
                    "last_read_message_no": receipt["last_read_message_no"],
                },
                recipient_user_nos=receipt["recipient_user_nos"],
            )
            return

        if msg_type == "chat:edit":
            rate_limiter.check(f"ws:mutate:{user.user_no}", max_requests=30, window_seconds=30)
            message_no = msg.get("message_no")
            body = msg.get("body")
            if not isinstance(message_no, int) or not isinstance(body, str) or not body.strip():
                return
            result = await asyncio.to_thread(
                _run_chat_db, chat_service.edit_message, user, message_no, body
            )
            await ws_manager.broadcast_chat_event(
                company_no=user.company_no,
                event_type="chat:message_updated",
                data=result["message"],
                recipient_user_nos=result["recipient_user_nos"],
            )
            return

        if msg_type == "chat:delete":
            rate_limiter.check(f"ws:mutate:{user.user_no}", max_requests=30, window_seconds=30)
            message_no = msg.get("message_no")
            if not isinstance(message_no, int):
                return
            result = await asyncio.to_thread(
                _run_chat_db, chat_service.delete_message, user, message_no
            )
            await ws_manager.broadcast_chat_event(
                company_no=user.company_no,
                event_type="chat:message_deleted",
                data=result["message"],
                recipient_user_nos=result["recipient_user_nos"],
            )
            return

        if msg_type == "chat:react":
            rate_limiter.check(f"ws:mutate:{user.user_no}", max_requests=40, window_seconds=30)
            message_no = msg.get("message_no")
            emoji = msg.get("emoji")
            if not isinstance(message_no, int) or not isinstance(emoji, str):
                return
            result = await asyncio.to_thread(
                _run_chat_db, chat_service.toggle_reaction, user, message_no, emoji
            )
            await ws_manager.broadcast_chat_event(
                company_no=user.company_no,
                event_type="chat:message_updated",
                data=result["message"],
                recipient_user_nos=result["recipient_user_nos"],
            )
            return

        if msg_type == "chat:pin":
            rate_limiter.check(f"ws:mutate:{user.user_no}", max_requests=20, window_seconds=30)
            message_no = msg.get("message_no")
            if not isinstance(message_no, int):
                return
            result = await asyncio.to_thread(
                _run_chat_db, chat_service.toggle_pin, user, message_no
            )
            await ws_manager.broadcast_chat_event(
                company_no=user.company_no,
                event_type="chat:message_updated",
                data=result["message"],
                recipient_user_nos=result["recipient_user_nos"],
            )
            return
    except HTTPException as exc:
        await websocket.send_json(
            {
                "type": "chat:error",
                "detail": exc.detail,
                "action": msg_type,
                "client_temp_id": msg.get("client_temp_id"),
            }
        )
    except Exception:
        await websocket.send_json(
            {
                "type": "chat:error",
                "detail": "Unable to process live chat event.",
                "action": msg_type,
                "client_temp_id": msg.get("client_temp_id"),
            }
        )


@router.post("/ticket")
def issue_ws_ticket(
    token_payload: dict = Depends(get_token_payload),
    current_user: User = Depends(get_current_user),
):
    """Issues a short-lived, single-use WebSocket handshake ticket so JWTs never appear in URLs."""
    rate_limiter.check(f"ws:ticket:{current_user.user_no}", max_requests=30, window_seconds=60)
    ticket = ws_ticket_store.issue(
        user_no=current_user.user_no,
        company_no=current_user.company_no,
        jti=str(token_payload.get("jti") or ""),
        token_exp=float(token_payload.get("exp") or 0.0),
        ttl_seconds=settings.WS_TICKET_EXPIRE_SECONDS,
    )
    return {
        "ticket": ticket,
        "expires_in_seconds": settings.WS_TICKET_EXPIRE_SECONDS,
    }


@router.websocket("")
async def websocket_endpoint(
    websocket: WebSocket,
    ticket: str | None = Query(default=None),
):
    # Cross-Site WebSocket Hijacking (CSWSH) protection
    if not _is_origin_allowed(websocket.headers.get("origin")):
        await websocket.close(code=4403, reason="Forbidden origin")
        return

    auth_result = _authenticate_ws_connection(
        ticket=ticket,
        auth_header=websocket.headers.get("authorization", ""),
    )
    if not auth_result:
        await websocket.close(code=4401, reason="Unauthorized")
        return

    user, jti, token_exp = auth_result

    client = await ws_manager.connect(
        websocket=websocket,
        company_no=user.company_no,
        user_no=user.user_no,
        email=user.email,
        jti=jti,
        token_exp=token_exp,
        full_name=user.full_name,
        role=user.role,
        avatar_url=user.avatar_url,
    )
    if not client:
        return

    try:
        stats = ws_manager.get_company_stats(user.company_no)
        recent = ws_manager.get_recent_notifications(
            company_no=user.company_no,
            user_no=user.user_no,
            limit=25,
        )
        await websocket.send_json(
            {
                "type": "connected",
                "company_no": user.company_no,
                "user_no": user.user_no,
                "recent_notifications": recent,
                **stats,
                "ts": datetime.now(timezone.utc).isoformat(),
            }
        )

        while True:
            raw_text = await websocket.receive_text()

            # Continuous session revocation & expiration check
            if token_revocation_store.is_revoked(client.jti) or (
                client.token_exp and client.token_exp < time.time()
            ):
                await websocket.close(code=4401, reason="Session expired or revoked")
                break

            # Enforce strict maximum WebSocket frame payload size (16 KB)
            if len(raw_text.encode("utf-8")) > settings.WS_MAX_FRAME_BYTES:
                await websocket.send_json(
                    {
                        "type": "chat:error",
                        "detail": "Message payload exceeds maximum allowed size.",
                    }
                )
                continue

            try:
                msg = json.loads(raw_text)
            except json.JSONDecodeError:
                continue

            if not isinstance(msg, dict):
                continue

            msg_type = msg.get("type")
            if msg_type == "ping":
                await websocket.send_json(
                    {"type": "pong", "ts": datetime.now(timezone.utc).isoformat()}
                )
            elif msg_type == "mark_read" and isinstance(msg.get("id"), str):
                ws_manager.mark_read(
                    company_no=user.company_no,
                    user_no=user.user_no,
                    notification_id=msg["id"],
                )
            elif msg_type == "mark_all_read":
                ws_manager.mark_all_read(
                    company_no=user.company_no,
                    user_no=user.user_no,
                )
            elif isinstance(msg_type, str) and msg_type.startswith("chat:"):
                await _handle_chat_ws_frame(websocket, user, msg)
    except WebSocketDisconnect:
        pass
    finally:
        await ws_manager.disconnect(client)


@router.get("/status")
def get_ws_status(current_user: User = Depends(get_current_user)):
    return {
        "company_no": current_user.company_no,
        "websocket": "ready",
        **ws_manager.get_company_stats(current_user.company_no),
    }


@router.post("/broadcast", status_code=status.HTTP_201_CREATED)
async def broadcast_notification(
    body: BroadcastNotificationRequest,
    current_user: User = Depends(get_current_user),
):
    if (current_user.role or "").lower() != "admin":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Only workspace administrators can broadcast company-wide notifications.",
        )
    rate_limiter.check(f"ws:broadcast:{current_user.user_no}", max_requests=10, window_seconds=60)
    return await ws_manager.publish_notification(
        company_no=current_user.company_no,
        title=body.title,
        message=body.message,
        category=body.category,
        severity=body.severity,
        href=body.href,
        target_user_no=body.target_user_no,
        actor_email=current_user.email,
        metadata=body.metadata,
    )


@router.post("/test", status_code=status.HTTP_201_CREATED)
async def send_test_ws_notification(current_user: User = Depends(get_current_user)):
    rate_limiter.check(f"ws:test:{current_user.user_no}", max_requests=10, window_seconds=60)
    return await ws_manager.publish_notification(
        company_no=current_user.company_no,
        title="WebSocket real-time channel live",
        message=f"Instant broadcast triggered by {current_user.full_name} ({current_user.email}).",
        category="system",
        severity="success",
        href="/user-access-control/reports/audit-security",
        actor_email=current_user.email,
        metadata={"source": "ws_test"},
    )
