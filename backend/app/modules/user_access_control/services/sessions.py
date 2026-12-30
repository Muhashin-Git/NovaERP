"""Session registry, login history, device trust, and account-lockout enforcement.

Every telemetry function is defensive so transient DB issues never lock out
legitimate users, while explicit policy checks (locked/expired/suspended)
intentionally raise HTTP 403/401.
"""

from __future__ import annotations

import logging
import uuid
from dataclasses import dataclass
from datetime import datetime, timedelta, timezone

from fastapi import HTTPException, status
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.orm import Session

from app.core.rate_limit import token_revocation_store
from app.core.security import decode_token
from app.core.ws_manager import ws_manager
from app.models.auth import User, UserTrustedDevice
from app.models.user_access_control import (
    SecAccessPolicy,
    SecLoginHistory,
    SecUser,
    SecUserOrganization,
    SecUserSession,
)
from app.modules.user_access_control.services.common import utcnow
from app.modules.user_access_control.services.monitoring import (
    detect_login_anomalies,
    record_security_event,
)

logger = logging.getLogger("novaerp.uac.sessions")


def _token_meta(token: str) -> tuple[str | None, datetime | None]:
    payload = decode_token(token) or {}
    exp = payload.get("exp")
    expires = datetime.fromtimestamp(exp, tz=timezone.utc).replace(tzinfo=None) if exp else None
    return payload.get("jti"), expires


def _revoke_jti(jti: str | None, expires_at: datetime | None) -> None:
    if not jti:
        return
    exp = (expires_at or utcnow() + timedelta(days=8)).replace(tzinfo=timezone.utc).timestamp()
    token_revocation_store.revoke(jti, exp)


@dataclass
class EffectiveSecurityPolicy:
    min_password_length: int = 12
    require_complexity: int = 1
    password_expiry_days: int = 90
    max_failed_attempts: int = 5
    lockout_minutes: int = 15
    idle_timeout_minutes: int = 30
    max_concurrent_sessions: int = 5
    mfa_mode: str = "NEW_DEVICE"
    device_trust_days: int = 30


def get_policy_config(db: Session, company_no: int, policy_type: str) -> dict:
    row = (
        db.query(SecAccessPolicy)
        .filter(
            SecAccessPolicy.company_no == company_no,
            SecAccessPolicy.policy_type == policy_type,
            SecAccessPolicy.is_active == 1,
            SecAccessPolicy.is_enforced == 1,
        )
        .order_by(SecAccessPolicy.priority.asc())
        .first()
    )
    return dict(row.config_json or {}) if row else {}


def get_policy(db: Session, company_no: int) -> EffectiveSecurityPolicy:
    """Resolve unified security policy snapshot directly from ``sec_access_policy``."""
    auth_cfg = get_policy_config(db, company_no, "AUTH_POLICY")
    pwd_cfg = get_policy_config(db, company_no, "PASSWORD_POLICY")
    mfa_cfg = get_policy_config(db, company_no, "MFA_POLICY")
    complexity = 1 if any(
        bool(pwd_cfg.get(k, True))
        for k in ("require_uppercase", "require_lowercase", "require_digit", "require_symbol")
    ) else 0
    return EffectiveSecurityPolicy(
        min_password_length=int(pwd_cfg.get("min_password_length", 12)),
        require_complexity=complexity,
        password_expiry_days=int(pwd_cfg.get("password_expiry_days", 90)),
        max_failed_attempts=int(pwd_cfg.get("max_failed_attempts", 5)),
        lockout_minutes=int(pwd_cfg.get("lockout_minutes", 15)),
        idle_timeout_minutes=int(auth_cfg.get("idle_timeout_minutes", 30)),
        max_concurrent_sessions=int(auth_cfg.get("max_concurrent_sessions", 5)),
        mfa_mode=str(mfa_cfg.get("mfa_mode", "NEW_DEVICE")),
        device_trust_days=int(auth_cfg.get("device_trust_days", 30)),
    )


def ensure_sec_user(db: Session, user: User) -> SecUser:
    sec_user = db.get(SecUser, user.user_no)
    if sec_user is None:
        base_username = (user.email.split("@", 1)[0] or f"user{user.user_no}").lower()[:60]
        candidate = base_username
        if db.query(SecUser).filter(SecUser.username == candidate).first():
            candidate = f"{base_username}_{user.user_no}"
        sec_user = SecUser(
            user_no=user.user_no,
            username=candidate,
            email=user.email.lower(),
            account_status="ACTIVE" if user.is_active == 1 else "INACTIVE",
            must_change_password=0,
            password_changed_at=user.created_at,
            last_login_at=user.last_login_at,
            is_active=user.is_active,
            created_by=user.created_by,
            company_no=user.company_no,
        )
        db.add(sec_user)
        db.flush()
    return sec_user


def enforce_account_status(db: Session, user: User) -> tuple[bool, bool]:
    """Reject sign-in for LOCKED/SUSPENDED/INACTIVE/EXPIRED accounts.

    Returns ``(must_change_password, password_expired)``.
    """
    now = utcnow()
    try:
        sec_u = db.get(SecUser, user.user_no)
    except SQLAlchemyError:
        logger.exception("Unable to read account status for user %s", user.user_no)
        db.rollback()
        return False, False

    if user.is_active != 1:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Account is deactivated. Contact your security administrator.",
        )

    if sec_u:
        if sec_u.deleted_at is not None or sec_u.account_status == "INACTIVE":
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Account is inactive. Contact your security administrator.",
            )
        if sec_u.account_expires_at and sec_u.account_expires_at <= now:
            sec_u.account_status = "EXPIRED"
            db.commit()
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Account has expired. Contact your security administrator.",
            )
        if sec_u.account_status == "LOCKED":
            if sec_u.locked_until and sec_u.locked_until <= now:
                sec_u.account_status = "ACTIVE"
                sec_u.locked_until = None
                sec_u.failed_login_attempts = 0
                sec_u.status_reason = None
                db.commit()
            else:
                raise HTTPException(
                    status_code=status.HTTP_403_FORBIDDEN,
                    detail="Account is locked. Please wait for lockout expiration or contact an administrator.",
                )
        elif sec_u.account_status in ("SUSPENDED", "EXPIRED"):
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail=f"Account is {sec_u.account_status.lower()}. Contact your security administrator.",
            )

    must_change = bool(sec_u and sec_u.must_change_password)
    pwd_expired = False
    policy = get_policy(db, user.company_no)
    expiry_days = policy.password_expiry_days
    if sec_u and sec_u.password_expires_at and sec_u.password_expires_at <= now:
        pwd_expired = True
    elif expiry_days and expiry_days > 0 and sec_u and sec_u.password_changed_at:
        if (now - sec_u.password_changed_at).days >= expiry_days:
            pwd_expired = True

    return must_change or pwd_expired, pwd_expired


def record_failed_attempt_db(
    db: Session,
    *,
    user: User | None,
    identifier: str,
    ip_address: str | None,
    device_info: str | None,
    max_failures: int = 5,
    lockout_minutes: int = 15,
) -> None:
    """Increment persistent failed login counter and enforce DB account lockout."""
    if not user:
        detect_login_anomalies(
            db,
            company_no=1,
            user=None,
            identifier=identifier,
            ip_address=ip_address,
            device_info=device_info,
            failed=True,
            failed_threshold=max(3, max_failures - 1),
        )
        db.commit()
        return

    try:
        sec_u = ensure_sec_user(db, user)
        sec_u.failed_login_attempts = int(sec_u.failed_login_attempts or 0) + 1
        if sec_u.failed_login_attempts >= max_failures:
            until = utcnow() + timedelta(minutes=lockout_minutes)
            sec_u.account_status = "LOCKED"
            sec_u.locked_until = until
            sec_u.status_reason = f"Auto-locked after {sec_u.failed_login_attempts} failed login attempts"
            record_security_event(
                db,
                company_no=user.company_no,
                event_type="ACCOUNT_LOCKED",
                severity="HIGH",
                summary=f"Account {user.email} locked after {sec_u.failed_login_attempts} failed attempts.",
                user=user,
                ip_address=ip_address,
                device_info=device_info,
                details={"failed_attempts": sec_u.failed_login_attempts, "lockout_minutes": lockout_minutes},
                commit=False,
            )
        detect_login_anomalies(
            db,
            company_no=user.company_no,
            user=user,
            identifier=user.email,
            ip_address=ip_address,
            device_info=device_info,
            failed=True,
            failed_threshold=max(3, max_failures - 1),
        )
        db.commit()
    except SQLAlchemyError:
        logger.exception("Failed updating failed_login_attempts")
        db.rollback()


def reset_failed_attempts_db(db: Session, user: User, ip_address: str | None) -> None:
    try:
        sec_u = ensure_sec_user(db, user)
        sec_u.failed_login_attempts = 0
        sec_u.last_login_at = utcnow()
        sec_u.last_login_ip = ip_address
        db.flush()
    except SQLAlchemyError:
        logger.exception("Failed resetting failed_login_attempts")
        db.rollback()


def _user_default_branch(db: Session, user: User) -> tuple[int, str]:
    mapping = (
        db.query(SecUserOrganization)
        .filter(
            SecUserOrganization.user_no == user.user_no,
            SecUserOrganization.is_active == 1,
        )
        .order_by(SecUserOrganization.is_default.desc(), SecUserOrganization.user_org_no.asc())
        .first()
    )
    if mapping:
        return int(mapping.org_no), mapping.branch_code
    return int(user.company_no), "HQ"


def record_login_event(
    db: Session,
    *,
    email: str,
    event_type: str,
    user: User | None = None,
    ip_address: str | None = None,
    user_agent: str | None = None,
    device_name: str | None = None,
    browser: str | None = None,
    os_name: str | None = None,
    mfa_method: str | None = None,
    reason: str | None = None,
    commit: bool = True,
) -> None:
    try:
        success = 0 if any(k in event_type for k in ("FAIL", "BLOCK", "LOCK", "DENY")) else 1
        cno = user.company_no if user else 1
        org_no, branch_code = _user_default_branch(db, user) if user else (1, "HQ")
        username = email[:180]
        if user:
            sec_u = db.get(SecUser, user.user_no)
            if sec_u and sec_u.username:
                username = sec_u.username

        db.add(
            SecLoginHistory(
                user_no=user.user_no if user else None,
                username=username,
                email=email[:180],
                event_type=event_type[:30],
                success=success,
                mfa_method=mfa_method,
                ip_address=ip_address,
                device_name=device_name,
                browser=browser,
                os=os_name,
                user_agent=(user_agent or "")[:300] or None,
                org_no=org_no,
                branch_code=branch_code,
                failure_reason=reason[:300] if reason else None,
                risk_score=60 if not success else 0,
                created_by=user.user_no if user else None,
                company_no=cno,
            )
        )
        if success == 1 and event_type in ("LOGIN_SUCCESS", "OTP_VERIFIED", "TOTP_VERIFIED") and user:
            detect_login_anomalies(
                db,
                company_no=cno,
                user=user,
                identifier=user.email,
                ip_address=ip_address,
                device_info=device_name or user_agent,
                failed=False,
            )
        if commit:
            db.commit()
    except SQLAlchemyError:
        logger.exception("Failed to record login event")
        db.rollback()


def sync_trusted_device(
    db: Session,
    *,
    user: User,
    device_fingerprint: str,
    device_name: str,
    browser: str | None,
    os_name: str | None,
    ip_address: str | None,
    user_agent: str | None,
    verified_method: str = "EMAIL_OTP",
    trust_days: int = 30,
) -> None:
    now = utcnow()
    existing = (
        db.query(UserTrustedDevice)
        .filter(
            UserTrustedDevice.user_id == user.user_no,
            UserTrustedDevice.device_fingerprint == device_fingerprint,
        )
        .first()
    )
    if existing:
        existing.is_active = 1
        existing.is_trusted = 1
        existing.device_name = device_name or existing.device_name
        existing.browser = browser
        existing.os = os_name
        existing.ip_address = ip_address
        existing.user_agent = user_agent
        existing.trusted_at = now
        existing.last_login_at = now
        existing.updated_by = user.user_no
        existing.update_at = now
    else:
        db.add(
            UserTrustedDevice(
                user_id=user.user_no,
                device_fingerprint=device_fingerprint,
                device_name=device_name or "Trusted Browser",
                browser=browser,
                os=os_name,
                ip_address=ip_address,
                user_agent=user_agent,
                is_trusted=1,
                trusted_at=now,
                last_login_at=now,
                created_by=user.user_no,
                company_no=user.company_no,
            )
        )


def terminate_session(session: SecUserSession, reason: str) -> None:
    """Revoke a session's tokens, close its sockets and mark it revoked."""
    _revoke_jti(session.access_jti, session.expires_at)
    _revoke_jti(session.refresh_jti, session.expires_at)
    session.revoked_at = utcnow()
    session.revoke_reason = reason[:120]
    session.is_active = 0
    if session.access_jti:
        ws_manager.disconnect_user_sockets_sync(
            company_no=session.company_no, user_no=session.user_no, jti=session.access_jti, reason=reason
        )


def open_session(
    db: Session,
    *,
    user: User,
    access_token: str,
    refresh_token: str,
    ip_address: str | None,
    user_agent: str | None,
    device_name: str | None,
    browser: str | None = None,
    os_name: str | None = None,
    device_fingerprint: str | None = None,
    session_id: str | None = None,
) -> str | None:
    try:
        access_jti, _ = _token_meta(access_token)
        refresh_jti, refresh_exp = _token_meta(refresh_token)
        now = utcnow()
        policy = get_policy(db, user.company_no)
        auth_cfg = get_policy_config(db, user.company_no, "AUTH_POLICY")
        idle_mins = policy.idle_timeout_minutes if policy else 30
        abs_hours = int(auth_cfg.get("absolute_session_hours", 24))
        org_no, branch_code = _user_default_branch(db, user)
        sid = session_id or str(uuid.uuid4())

        db.add(
            SecUserSession(
                session_id=sid,
                user_no=user.user_no,
                access_jti=access_jti,
                refresh_jti=refresh_jti,
                device_fingerprint=device_fingerprint,
                device_name=device_name,
                browser=browser,
                os=os_name,
                ip_address=ip_address,
                user_agent=(user_agent or "")[:300] or None,
                org_no=org_no,
                branch_code=branch_code,
                last_seen_at=now,
                idle_expires_at=now + timedelta(minutes=max(5, idle_mins)),
                absolute_expires_at=now + timedelta(hours=max(1, abs_hours)),
                expires_at=refresh_exp,
                created_by=user.user_no,
                company_no=user.company_no,
            )
        )
        db.flush()

        # Enforce concurrent-session ceiling (oldest sessions evicted)
        limit = policy.max_concurrent_sessions if policy else 5
        open_sessions = (
            db.query(SecUserSession)
            .filter(SecUserSession.user_no == user.user_no, SecUserSession.revoked_at.is_(None))
            .order_by(SecUserSession.last_seen_at.desc())
            .all()
        )
        for stale in open_sessions[limit:]:
            terminate_session(stale, "Concurrent session limit exceeded")
        db.commit()
        return sid
    except SQLAlchemyError:
        logger.exception("Failed to open session for user %s", user.user_no)
        db.rollback()
        return None


def rotate_session(
    db: Session,
    *,
    old_refresh_jti: str | None,
    access_token: str,
    refresh_token: str,
    ip_address: str | None = None,
) -> None:
    if not old_refresh_jti:
        return
    try:
        session = db.query(SecUserSession).filter(SecUserSession.refresh_jti == old_refresh_jti).first()
        if session is None or session.revoked_at is not None:
            return
        now = utcnow()
        policy = get_policy(db, session.company_no)
        idle_mins = policy.idle_timeout_minutes if policy else 30
        session.access_jti, _ = _token_meta(access_token)
        session.refresh_jti, session.expires_at = _token_meta(refresh_token)
        session.last_seen_at = now
        session.idle_expires_at = now + timedelta(minutes=max(5, idle_mins))
        if ip_address:
            session.ip_address = ip_address
        db.commit()
    except SQLAlchemyError:
        logger.exception("Failed to rotate session")
        db.rollback()


def is_session_revoked(db: Session, refresh_jti: str | None) -> bool:
    if not refresh_jti:
        return False
    try:
        session = db.query(SecUserSession).filter(SecUserSession.refresh_jti == refresh_jti).first()
        if not session:
            return False
        now = utcnow()
        if session.revoked_at is not None:
            return True
        if session.absolute_expires_at and session.absolute_expires_at <= now:
            terminate_session(session, "Absolute session timeout reached")
            db.commit()
            return True
        if session.idle_expires_at and session.idle_expires_at <= now:
            terminate_session(session, "Idle session timeout reached")
            db.commit()
            return True
        return False
    except SQLAlchemyError:
        db.rollback()
        return False


def handle_refresh_reuse_if_detected(
    db: Session,
    *,
    user_no: int | None,
    company_no: int,
    refresh_jti: str | None,
    ip_address: str | None,
) -> None:
    """If a revoked/rotated refresh token is replayed, revoke all user sessions and raise a critical alert."""
    if not user_no or not refresh_jti:
        return
    try:
        revoked_count = close_all_sessions(db, user_no=user_no, reason="Refresh token reuse detected")
        record_security_event(
            db,
            company_no=company_no,
            event_type="SUSPICIOUS_SESSION_REPLAY",
            severity="CRITICAL",
            summary=f"Revoked refresh token replayed for user #{user_no}; terminated {revoked_count} active session(s).",
            user_no=user_no,
            ip_address=ip_address,
            details={"replayed_jti": refresh_jti[:16], "revoked_sessions": revoked_count},
            commit=False,
        )
        db.commit()
    except SQLAlchemyError:
        logger.exception("Failed handling refresh token reuse")
        db.rollback()


def close_session(db: Session, *, access_jti: str | None, reason: str) -> None:
    if not access_jti:
        return
    try:
        session = db.query(SecUserSession).filter(SecUserSession.access_jti == access_jti).first()
        if session and session.revoked_at is None:
            terminate_session(session, reason)
            db.commit()
    except SQLAlchemyError:
        logger.exception("Failed to close session")
        db.rollback()


def close_all_sessions(db: Session, *, user_no: int, reason: str) -> int:
    sessions = (
        db.query(SecUserSession)
        .filter(SecUserSession.user_no == user_no, SecUserSession.revoked_at.is_(None))
        .all()
    )
    for session in sessions:
        terminate_session(session, reason)
    return len(sessions)
