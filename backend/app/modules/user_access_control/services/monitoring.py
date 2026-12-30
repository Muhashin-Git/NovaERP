"""Security monitoring, anomaly detection & actionable alert service.

Detects and records:
- Multiple failed login attempts / brute-force attacks
- Suspicious IP or unusual login activity
- Unauthorized API access attempts (HTTP 403)
- Suspicious session activity (refresh token reuse, session hijacking signs)
- Privilege escalation attempts
- Unusual data exports
"""

from __future__ import annotations

import logging
import secrets
from datetime import timedelta
from typing import Any

from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.orm import Session

from app.models.auth import User
from app.models.user_access_control import SecLoginHistory, SecSecurityEvent
from app.modules.user_access_control.services.common import utcnow

logger = logging.getLogger("novaerp.uac.monitoring")

_REDACTED = {"password", "new_password", "password_hash", "secret", "totp_secret", "token", "refresh_token"}


def _scrub(data: Any) -> Any:
    if isinstance(data, dict):
        return {k: ("***" if k.lower() in _REDACTED else _scrub(v)) for k, v in data.items()}
    if isinstance(data, list):
        return [_scrub(v) for v in data]
    return data


def record_security_event(
    db: Session,
    *,
    company_no: int,
    event_type: str,
    severity: str,
    summary: str,
    user: User | None = None,
    user_no: int | None = None,
    username: str | None = None,
    module_code: str | None = "UAC",
    ip_address: str | None = None,
    device_info: str | None = None,
    details: dict[str, Any] | None = None,
    commit: bool = False,
) -> SecSecurityEvent | None:
    """Persist a structured security alert/event to ``sec_security_event``."""
    try:
        row = SecSecurityEvent(
            event_code=f"SEC-{secrets.token_hex(4).upper()}",
            event_type=event_type[:40],
            severity=severity if severity in ("LOW", "MEDIUM", "HIGH", "CRITICAL") else "MEDIUM",
            user_no=user.user_no if user else user_no,
            username=(username or (user.email if user else None) or "")[:180] or None,
            module_code=(module_code or "UAC")[:30],
            ip_address=ip_address,
            device_info=(device_info or "")[:300] or None,
            summary=summary[:300],
            details_json=_scrub(details or {}),
            status="OPEN",
            created_by=user.user_no if user else user_no,
            company_no=company_no,
        )
        db.add(row)
        if commit:
            db.commit()
        if severity in ("HIGH", "CRITICAL"):
            logger.warning("SECURITY_ALERT [%s] %s: %s (ip=%s)", severity, event_type, summary, ip_address)
        return row
    except SQLAlchemyError:
        logger.exception("Failed to record security event %s", event_type)
        db.rollback()
        return None


def detect_login_anomalies(
    db: Session,
    *,
    company_no: int,
    user: User | None,
    identifier: str,
    ip_address: str | None,
    device_info: str | None,
    failed: bool,
    failed_threshold: int = 3,
) -> None:
    """Evaluate recent login history for brute-force bursts or new/suspicious IPs."""
    now = utcnow()
    window_start = now - timedelta(minutes=15)
    try:
        if failed:
            recent_fails = (
                db.query(SecLoginHistory)
                .filter(
                    SecLoginHistory.company_no == company_no,
                    SecLoginHistory.success == 0,
                    SecLoginHistory.created_at >= window_start,
                    (SecLoginHistory.ip_address == ip_address) | (SecLoginHistory.email == identifier),
                )
                .count()
            )
            if recent_fails >= failed_threshold:
                severity = "CRITICAL" if recent_fails >= failed_threshold + 2 else "HIGH"
                record_security_event(
                    db,
                    company_no=company_no,
                    event_type="MULTIPLE_FAILED_LOGINS",
                    severity=severity,
                    summary=f"{recent_fails} failed login attempts for '{identifier}' from {ip_address or 'unknown'} within 15m.",
                    user=user,
                    username=identifier,
                    ip_address=ip_address,
                    device_info=device_info,
                    details={"recent_failures_15m": recent_fails, "threshold": failed_threshold},
                    commit=False,
                )
        elif user and ip_address:
            prior_same_ip = (
                db.query(SecLoginHistory.history_no)
                .filter(
                    SecLoginHistory.company_no == company_no,
                    SecLoginHistory.user_no == user.user_no,
                    SecLoginHistory.success == 1,
                    SecLoginHistory.ip_address == ip_address,
                )
                .first()
            )
            any_prior_login = (
                db.query(SecLoginHistory.history_no)
                .filter(
                    SecLoginHistory.company_no == company_no,
                    SecLoginHistory.user_no == user.user_no,
                    SecLoginHistory.success == 1,
                )
                .first()
            )
            if any_prior_login and not prior_same_ip:
                record_security_event(
                    db,
                    company_no=company_no,
                    event_type="SUSPICIOUS_IP_LOGIN",
                    severity="MEDIUM",
                    summary=f"Successful login for {user.email} from previously unseen IP {ip_address}.",
                    user=user,
                    ip_address=ip_address,
                    device_info=device_info,
                    details={"new_ip": ip_address},
                    commit=False,
                )
    except SQLAlchemyError:
        logger.exception("Anomaly check failed")
        db.rollback()
