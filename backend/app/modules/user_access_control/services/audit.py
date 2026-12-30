"""Append-only, SHA-256 hash-chained security audit trail."""

from __future__ import annotations

import hashlib
import json
import uuid
from typing import Any

from sqlalchemy import text
from sqlalchemy.orm import Session

from app.models.auth import User
from app.models.user_access_control import SecAuditLog

GENESIS_HASH = "0" * 64
_LOCK_NAMESPACE = 73_000_000
_REDACTED_KEYS = {
    "password",
    "new_password",
    "current_password",
    "password_hash",
    "secret",
    "totp_secret",
    "token",
    "access_token",
    "refresh_token",
    "recovery_codes",
}


def _redact(value: Any) -> Any:
    if isinstance(value, dict):
        return {k: ("***" if k.lower() in _REDACTED_KEYS else _redact(v)) for k, v in value.items()}
    if isinstance(value, list):
        return [_redact(v) for v in value]
    return value


def _normalize(value: Any) -> Any:
    """Round-trip through JSON so the stored JSONB and the hashed payload match."""
    if value is None:
        return None
    return json.loads(json.dumps(_redact(value), default=str))


def _canonical(value: Any) -> str:
    return "" if value is None else json.dumps(value, sort_keys=True, separators=(",", ":"))


def _compute_hash(row: SecAuditLog | dict[str, Any], prev_hash: str) -> str:
    get = row.get if isinstance(row, dict) else lambda k: getattr(row, k)
    payload = "|".join(
        [
            prev_hash,
            str(get("event_id")),
            str(get("actor_email") or ""),
            str(get("action")),
            str(get("resource")),
            str(get("record_id") or ""),
            str(get("outcome")),
            _canonical(get("before_data")),
            _canonical(get("after_data")),
        ]
    )
    return hashlib.sha256(payload.encode("utf-8")).hexdigest()


def record_audit(
    db: Session,
    *,
    actor: User | None,
    company_no: int,
    action: str,
    resource: str,
    record_id: Any = None,
    outcome: str = "SUCCESS",
    ip_address: str | None = None,
    before: Any = None,
    after: Any = None,
    module_code: str | None = None,
    branch_code: str | None = None,
    user_agent: str | None = None,
    session_id: str | None = None,
) -> SecAuditLog:
    """Append an audit event. Caller owns the transaction (commit)."""
    # Serialise writers per tenant so the hash chain never forks.
    db.execute(text("SELECT pg_advisory_xact_lock(:k)"), {"k": _LOCK_NAMESPACE + int(company_no)})
    last_hash = (
        db.query(SecAuditLog.entry_hash)
        .filter(SecAuditLog.company_no == company_no)
        .order_by(SecAuditLog.audit_no.desc())
        .limit(1)
        .scalar()
    ) or GENESIS_HASH

    inferred_mod = module_code or (resource.split(".", 1)[0].upper()[:30] if resource else "UAC")
    values = {
        "event_id": str(uuid.uuid4()),
        "actor_email": actor.email if actor else "system",
        "action": action[:60],
        "resource": resource[:100],
        "record_id": None if record_id is None else str(record_id)[:60],
        "outcome": outcome,
        "before_data": _normalize(before),
        "after_data": _normalize(after),
    }
    row = SecAuditLog(
        **values,
        actor_user_no=actor.user_no if actor else None,
        module_code=inferred_mod,
        branch_code=(branch_code or "HQ")[:40],
        ip_address=ip_address,
        user_agent=(user_agent or "")[:300] or None,
        session_id=session_id[:36] if session_id else None,
        prev_hash=last_hash,
        entry_hash=_compute_hash(values, last_hash),
        created_by=actor.user_no if actor else None,
        company_no=company_no,
    )
    db.add(row)
    return row


def verify_chain(db: Session, company_no: int) -> dict[str, Any]:
    rows = (
        db.query(SecAuditLog)
        .filter(SecAuditLog.company_no == company_no)
        .order_by(SecAuditLog.audit_no.asc())
        .all()
    )
    expected_prev = GENESIS_HASH
    broken: list[int] = []
    for row in rows:
        if row.prev_hash != expected_prev or row.entry_hash != _compute_hash(row, expected_prev):
            broken.append(row.audit_no)
        expected_prev = row.entry_hash
    return {
        "verified": not broken,
        "checked_records": len(rows),
        "broken_records": broken[:50],
        "head_hash": expected_prev,
    }
