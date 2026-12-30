"""Shared backend utility helpers for UTC timestamps and safe JSON parsing."""

from __future__ import annotations

import json
from datetime import datetime, timezone
from typing import TypeVar

T = TypeVar("T")


def utcnow() -> datetime:
    """Return current naive UTC datetime compatible with PostgreSQL timestamp columns."""
    return datetime.now(timezone.utc).replace(tzinfo=None)


def parse_iso_datetime(ts: str | None) -> datetime:
    """Parse an ISO-8601 timestamp string into a naive UTC datetime, falling back to now."""
    if not ts:
        return utcnow()
    try:
        dt = datetime.fromisoformat(ts.replace("Z", "+00:00"))
        if dt.tzinfo is not None:
            dt = dt.astimezone(timezone.utc).replace(tzinfo=None)
        return dt
    except Exception:
        return utcnow()


def safe_json_loads(raw: str | None, default: T) -> T:
    """Safely deserialize JSON text, returning `default` on null or malformed input."""
    if not raw:
        return default
    try:
        return json.loads(raw)
    except Exception:
        return default
