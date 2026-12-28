import secrets
import threading
import time
from collections import defaultdict, deque
from dataclasses import dataclass

from fastapi import HTTPException, status


class SlidingWindowRateLimiter:
    """In-memory thread-safe sliding-window rate limiter & brute-force guard with bounded memory."""

    def __init__(self, max_keys: int = 10000) -> None:
        self._lock = threading.Lock()
        self._hits: dict[str, deque[float]] = defaultdict(deque)
        self._failed_logins: dict[str, deque[float]] = defaultdict(deque)
        self._max_keys = max_keys

    def _prune_if_needed(self, store: dict[str, deque[float]], cutoff: float) -> None:
        if len(store) <= self._max_keys:
            return
        stale_keys = [k for k, q in store.items() if not q or q[-1] < cutoff]
        for k in stale_keys:
            store.pop(k, None)
        if len(store) > self._max_keys:
            # Evict oldest buckets to cap memory under distributed flood
            for k in list(store.keys())[: len(store) - self._max_keys]:
                store.pop(k, None)

    def check(self, key: str, max_requests: int, window_seconds: int) -> None:
        now = time.monotonic()
        cutoff = now - window_seconds
        with self._lock:
            self._prune_if_needed(self._hits, cutoff)
            q = self._hits[key]
            while q and q[0] < cutoff:
                q.popleft()
            if len(q) >= max_requests:
                retry_after = max(1, int(window_seconds - (now - q[0])))
                raise HTTPException(
                    status_code=status.HTTP_429_TOO_MANY_REQUESTS,
                    detail=f"Too many requests. Please try again in {retry_after} seconds.",
                    headers={"Retry-After": str(retry_after)},
                )
            q.append(now)

    def check_account_lockout(
        self, email: str, max_failures: int = 5, lockout_seconds: int = 900
    ) -> None:
        now = time.monotonic()
        cutoff = now - lockout_seconds
        with self._lock:
            self._prune_if_needed(self._failed_logins, cutoff)
            q = self._failed_logins[email]
            while q and q[0] < cutoff:
                q.popleft()
            if len(q) >= max_failures:
                retry_after = max(1, int(lockout_seconds - (now - q[0])))
                minutes = max(1, (retry_after + 59) // 60)
                raise HTTPException(
                    status_code=status.HTTP_429_TOO_MANY_REQUESTS,
                    detail=f"Account temporarily locked after repeated failed attempts. Try again in {minutes} minute(s).",
                    headers={"Retry-After": str(retry_after)},
                )

    def record_failed_login(self, email: str) -> None:
        with self._lock:
            self._failed_logins[email].append(time.monotonic())

    def clear_failed_logins(self, email: str) -> None:
        with self._lock:
            self._failed_logins.pop(email, None)


class TokenRevocationStore:
    """Tracks revoked JWT IDs (jti) until their natural expiration."""

    def __init__(self) -> None:
        self._lock = threading.Lock()
        self._revoked: dict[str, float] = {}

    def revoke(self, jti: str, exp_timestamp: float) -> None:
        if not jti:
            return
        with self._lock:
            self._cleanup()
            self._revoked[jti] = exp_timestamp

    def is_revoked(self, jti: str | None) -> bool:
        if not jti:
            return False
        with self._lock:
            self._cleanup()
            return jti in self._revoked

    def _cleanup(self) -> None:
        now = time.time()
        expired = [k for k, exp in self._revoked.items() if exp < now]
        for k in expired:
            del self._revoked[k]


@dataclass(frozen=True)
class WebSocketTicket:
    user_no: int
    company_no: int
    jti: str
    token_exp: float
    expires_at: float


class WebSocketTicketStore:
    """Single-use, short-lived WebSocket handshake ticket store (prevents JWT leakage in URLs)."""

    def __init__(self, max_tickets: int = 5000) -> None:
        self._lock = threading.Lock()
        self._tickets: dict[str, WebSocketTicket] = {}
        self._max_tickets = max_tickets

    def issue(
        self,
        *,
        user_no: int,
        company_no: int,
        jti: str,
        token_exp: float,
        ttl_seconds: int = 30,
    ) -> str:
        raw_ticket = secrets.token_urlsafe(32)
        now = time.time()
        with self._lock:
            self._cleanup(now)
            if len(self._tickets) >= self._max_tickets:
                oldest = next(iter(self._tickets))
                self._tickets.pop(oldest, None)
            self._tickets[raw_ticket] = WebSocketTicket(
                user_no=int(user_no),
                company_no=int(company_no),
                jti=jti,
                token_exp=float(token_exp),
                expires_at=now + max(5, int(ttl_seconds)),
            )
        return raw_ticket

    def consume(self, raw_ticket: str | None) -> WebSocketTicket | None:
        if not raw_ticket:
            return None
        now = time.time()
        with self._lock:
            self._cleanup(now)
            ticket = self._tickets.pop(raw_ticket, None)
            if not ticket or ticket.expires_at < now:
                return None
            return ticket

    def _cleanup(self, now: float) -> None:
        expired = [k for k, t in self._tickets.items() if t.expires_at < now]
        for k in expired:
            del self._tickets[k]


rate_limiter = SlidingWindowRateLimiter()
token_revocation_store = TokenRevocationStore()
ws_ticket_store = WebSocketTicketStore()
