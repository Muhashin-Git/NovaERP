import threading
import time
from collections import defaultdict, deque
from fastapi import HTTPException, status


class SlidingWindowRateLimiter:
    """In-memory thread-safe sliding-window rate limiter & brute-force guard."""

    def __init__(self) -> None:
        self._lock = threading.Lock()
        self._hits: dict[str, deque[float]] = defaultdict(deque)
        self._failed_logins: dict[str, deque[float]] = defaultdict(deque)

    def check(self, key: str, max_requests: int, window_seconds: int) -> None:
        now = time.monotonic()
        cutoff = now - window_seconds
        with self._lock:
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

    def check_account_lockout(self, email: str, max_failures: int = 5, lockout_seconds: int = 900) -> None:
        now = time.monotonic()
        cutoff = now - lockout_seconds
        with self._lock:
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


rate_limiter = SlidingWindowRateLimiter()
token_revocation_store = TokenRevocationStore()
