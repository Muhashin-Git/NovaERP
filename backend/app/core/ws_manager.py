from __future__ import annotations

import asyncio
from collections import defaultdict, deque
from dataclasses import dataclass
from datetime import datetime, timezone
from typing import Any
from uuid import uuid4

from fastapi import WebSocket

from app.core.config import settings

VALID_PRESENCE_STATUSES = {"online", "away", "busy"}


@dataclass(frozen=True)
class ActiveSocket:
    websocket: WebSocket
    company_no: int
    user_no: int
    email: str
    jti: str = ""
    token_exp: float = 0.0
    full_name: str = ""
    role: str = "member"
    avatar_url: str | None = None


class WebSocketManager:
    """Multi-tenant, company-scoped WebSocket hub with session tracking and connection caps."""

    def __init__(self, history_limit: int = 50) -> None:
        self._connections: dict[int, set[ActiveSocket]] = defaultdict(set)
        self._history: dict[int, deque[dict[str, Any]]] = defaultdict(
            lambda: deque(maxlen=history_limit)
        )
        self._user_status: dict[tuple[int, int], str] = {}
        self._lock = asyncio.Lock()
        self._loop: asyncio.AbstractEventLoop | None = None

    async def count_user_connections(self, company_no: int, user_no: int) -> int:
        async with self._lock:
            return sum(
                1
                for s in self._connections.get(int(company_no), set())
                if s.user_no == int(user_no)
            )

    async def connect(
        self,
        *,
        websocket: WebSocket,
        company_no: int,
        user_no: int,
        email: str,
        jti: str = "",
        token_exp: float = 0.0,
        full_name: str = "",
        role: str = "member",
        avatar_url: str | None = None,
    ) -> ActiveSocket | None:
        self._loop = asyncio.get_running_loop()

        if await self.count_user_connections(company_no, user_no) >= settings.WS_MAX_CONNECTIONS_PER_USER:
            await websocket.close(code=4429, reason="Too many active connections")
            return None

        await websocket.accept()
        client = ActiveSocket(
            websocket=websocket,
            company_no=int(company_no),
            user_no=int(user_no),
            email=email,
            jti=jti,
            token_exp=float(token_exp),
            full_name=full_name or email,
            role=role or "member",
            avatar_url=avatar_url,
        )
        async with self._lock:
            self._connections[client.company_no].add(client)
            self._user_status.setdefault((client.company_no, client.user_no), "online")

        await self.broadcast_presence(client.company_no)
        return client

    async def disconnect(self, client: ActiveSocket) -> None:
        async with self._lock:
            sockets = self._connections.get(client.company_no)
            if sockets:
                sockets.discard(client)
                still_connected = any(s.user_no == client.user_no for s in sockets)
                if not still_connected:
                    self._user_status.pop((client.company_no, client.user_no), None)
                if not sockets:
                    self._connections.pop(client.company_no, None)

        await self.broadcast_presence(client.company_no)

    async def disconnect_user_sockets(
        self,
        *,
        company_no: int,
        user_no: int,
        jti: str | None = None,
        reason: str = "Session revoked",
    ) -> int:
        async with self._lock:
            targets = [
                s
                for s in self._connections.get(int(company_no), set())
                if s.user_no == int(user_no) and (jti is None or s.jti == jti)
            ]

        closed = 0
        for client in targets:
            try:
                await client.websocket.close(code=4401, reason=reason)
            except Exception:
                pass
            await self.disconnect(client)
            closed += 1
        return closed

    def disconnect_user_sockets_sync(
        self,
        *,
        company_no: int,
        user_no: int,
        jti: str | None = None,
        reason: str = "Session revoked",
    ) -> None:
        """Thread-safe fire-and-forget socket termination for synchronous auth routes."""
        coro = self.disconnect_user_sockets(
            company_no=company_no,
            user_no=user_no,
            jti=jti,
            reason=reason,
        )
        try:
            loop = asyncio.get_running_loop()
            loop.create_task(coro)
            return
        except RuntimeError:
            pass

        if self._loop and self._loop.is_running():
            asyncio.run_coroutine_threadsafe(coro, self._loop)
        else:
            coro.close()

    async def set_user_status(self, company_no: int, user_no: int, status: str) -> str:
        normalized = status.strip().lower()
        if normalized not in VALID_PRESENCE_STATUSES:
            normalized = "online"
        async with self._lock:
            self._user_status[(int(company_no), int(user_no))] = normalized
        await self.broadcast_presence(int(company_no))
        return normalized

    def get_online_users(self, company_no: int) -> list[dict[str, Any]]:
        sockets = list(self._connections.get(int(company_no), set()))
        by_user: dict[int, dict[str, Any]] = {}
        for s in sockets:
            existing = by_user.get(s.user_no)
            if existing:
                existing["connections"] += 1
            else:
                by_user[s.user_no] = {
                    "user_no": s.user_no,
                    "full_name": s.full_name or s.email,
                    "email": s.email,
                    "role": s.role,
                    "avatar_url": s.avatar_url,
                    "status": self._user_status.get((int(company_no), s.user_no), "online"),
                    "connections": 1,
                }
        return sorted(by_user.values(), key=lambda u: u["full_name"].lower())

    def get_user_presence(self, company_no: int, user_no: int) -> str:
        sockets = self._connections.get(int(company_no), set())
        if not any(s.user_no == int(user_no) for s in sockets):
            return "offline"
        return self._user_status.get((int(company_no), int(user_no)), "online")

    def get_company_stats(self, company_no: int) -> dict[str, Any]:
        sockets = self._connections.get(int(company_no), set())
        online_list = self.get_online_users(company_no)
        return {
            "active_connections": len(sockets),
            "online_users": len(online_list),
            "online_user_list": online_list,
        }

    def get_recent_notifications(
        self,
        *,
        company_no: int,
        user_no: int | None = None,
        limit: int = 25,
    ) -> list[dict[str, Any]]:
        history = list(self._history.get(int(company_no), ()))
        filtered: list[dict[str, Any]] = []
        for item in reversed(history):
            target = item.get("target_user_no")
            if user_no is not None and target is not None and int(target) != int(user_no):
                continue
            filtered.append(item)
            if len(filtered) >= limit:
                break
        return filtered

    def mark_read(self, *, company_no: int, user_no: int, notification_id: str) -> bool:
        for item in self._history.get(int(company_no), ()):
            if item["id"] == notification_id:
                if int(user_no) not in item["read_by"]:
                    item["read_by"].append(int(user_no))
                return True
        return False

    def mark_all_read(self, *, company_no: int, user_no: int) -> int:
        updated = 0
        for item in self._history.get(int(company_no), ()):
            if int(user_no) not in item["read_by"]:
                item["read_by"].append(int(user_no))
                updated += 1
        return updated

    async def _send_safe(self, client: ActiveSocket, payload: dict[str, Any]) -> bool:
        try:
            await client.websocket.send_json(payload)
            return True
        except Exception:
            return False

    async def send_to_users(
        self,
        company_no: int,
        payload: dict[str, Any],
        *,
        user_nos: set[int] | None = None,
        exclude_user_no: int | None = None,
    ) -> int:
        async with self._lock:
            targets = [
                client
                for client in self._connections.get(int(company_no), set())
                if (user_nos is None or client.user_no in user_nos)
                and (exclude_user_no is None or client.user_no != int(exclude_user_no))
            ]

        if not targets:
            return 0

        stale: list[ActiveSocket] = []
        delivered = 0
        for client in targets:
            ok = await self._send_safe(client, payload)
            if ok:
                delivered += 1
            else:
                stale.append(client)

        if stale:
            async with self._lock:
                sockets = self._connections.get(int(company_no))
                if sockets:
                    for dead in stale:
                        sockets.discard(dead)
                    if not sockets:
                        self._connections.pop(int(company_no), None)

        return delivered

    async def send_to_company(
        self,
        company_no: int,
        payload: dict[str, Any],
        *,
        target_user_no: int | None = None,
    ) -> int:
        user_nos = {int(target_user_no)} if target_user_no is not None else None
        return await self.send_to_users(company_no, payload, user_nos=user_nos)

    async def broadcast_presence(self, company_no: int) -> None:
        stats = self.get_company_stats(company_no)
        await self.send_to_company(
            company_no,
            {
                "type": "presence",
                "company_no": int(company_no),
                **stats,
                "ts": datetime.now(timezone.utc).isoformat(),
            },
        )

    async def broadcast_chat_event(
        self,
        *,
        company_no: int,
        event_type: str,
        data: dict[str, Any],
        recipient_user_nos: set[int] | None = None,
        exclude_user_no: int | None = None,
    ) -> int:
        return await self.send_to_users(
            int(company_no),
            {
                "type": event_type,
                "data": data,
                "ts": datetime.now(timezone.utc).isoformat(),
            },
            user_nos=recipient_user_nos,
            exclude_user_no=exclude_user_no,
        )

    async def publish_notification(
        self,
        *,
        company_no: int,
        title: str,
        message: str,
        category: str = "system",
        severity: str = "info",
        href: str = "/dashboard",
        target_user_no: int | None = None,
        actor_email: str | None = None,
        metadata: dict[str, Any] | None = None,
    ) -> dict[str, Any]:
        item: dict[str, Any] = {
            "id": uuid4().hex,
            "company_no": int(company_no),
            "target_user_no": int(target_user_no) if target_user_no is not None else None,
            "title": title.strip(),
            "message": message.strip(),
            "category": category.strip() or "system",
            "severity": severity.strip() or "info",
            "href": href.strip() or "/dashboard",
            "actor_email": actor_email or "",
            "metadata": metadata or {},
            "read_by": [],
            "created_at": datetime.now(timezone.utc).isoformat(),
        }

        self._history[int(company_no)].append(item)

        delivered = await self.send_to_company(
            int(company_no),
            {"type": "notification", "data": item},
            target_user_no=target_user_no,
        )
        return {**item, "delivered_connections": delivered}

    def publish_notification_sync(self, **kwargs: Any) -> None:
        """Thread-safe fire-and-forget helper for synchronous FastAPI routes/services."""
        coro = self.publish_notification(**kwargs)
        try:
            loop = asyncio.get_running_loop()
            loop.create_task(coro)
            return
        except RuntimeError:
            pass

        if self._loop and self._loop.is_running():
            asyncio.run_coroutine_threadsafe(coro, self._loop)
        else:
            coro.close()


ws_manager = WebSocketManager()
