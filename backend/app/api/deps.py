from datetime import datetime, timedelta, timezone

from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.rate_limit import token_revocation_store
from app.core.security import decode_token
from app.models.auth import User
from app.models.user_access_control import SecAccessPolicy, SecUser, SecUserSession

bearer_scheme = HTTPBearer(auto_error=False)


def get_token_payload(
    credentials: HTTPAuthorizationCredentials = Depends(bearer_scheme),
) -> dict:
    if not credentials or not credentials.credentials:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Authentication credentials were not provided.",
        )

    payload = decode_token(credentials.credentials)
    if not payload or payload.get("type") != "access":
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid or expired access token.",
        )

    if token_revocation_store.is_revoked(payload.get("jti")):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Session has been signed out. Please sign in again.",
        )
    return payload


def get_current_user(
    payload: dict = Depends(get_token_payload),
    db: Session = Depends(get_db),
) -> User:
    now = datetime.now(timezone.utc).replace(tzinfo=None)
    jti = payload.get("jti")
    if jti:
        try:
            session = (
                db.query(SecUserSession)
                .filter(SecUserSession.access_jti == jti)
                .first()
            )
            if session:
                if session.revoked_at is not None:
                    raise HTTPException(
                        status_code=status.HTTP_401_UNAUTHORIZED,
                        detail="Session has been terminated. Please sign in again.",
                    )
                if session.absolute_expires_at and session.absolute_expires_at <= now:
                    session.revoked_at = now
                    session.revoke_reason = "Absolute session timeout reached"
                    session.is_active = 0
                    db.commit()
                    raise HTTPException(
                        status_code=status.HTTP_401_UNAUTHORIZED,
                        detail="Session expired (maximum session duration reached).",
                    )
                if session.idle_expires_at and session.idle_expires_at <= now:
                    session.revoked_at = now
                    session.revoke_reason = "Idle session timeout reached"
                    session.is_active = 0
                    db.commit()
                    raise HTTPException(
                        status_code=status.HTTP_401_UNAUTHORIZED,
                        detail="Session expired due to inactivity.",
                    )
                # Sliding idle window touch (throttled to avoid writing on every rapid parallel request)
                if not session.last_seen_at or (now - session.last_seen_at).total_seconds() >= 60:
                    pol_cfg = (
                        db.query(SecAccessPolicy.config_json)
                        .filter(
                            SecAccessPolicy.company_no == session.company_no,
                            SecAccessPolicy.policy_type == "AUTH_POLICY",
                            SecAccessPolicy.is_active == 1,
                        )
                        .scalar()
                    ) or {}
                    idle_mins = int(pol_cfg.get("idle_timeout_minutes") or 30)
                    session.last_seen_at = now
                    session.idle_expires_at = now + timedelta(minutes=max(5, idle_mins))
                    db.commit()
        except HTTPException:
            raise
        except SQLAlchemyError:
            db.rollback()

    user_no = payload.get("uid")
    user = db.query(User).filter(User.user_no == user_no, User.is_active == 1).first()
    if not user:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="User account not found or inactive.",
        )

    try:
        sec_u = db.get(SecUser, user.user_no)
        if sec_u:
            if sec_u.deleted_at is not None or sec_u.account_status in ("LOCKED", "SUSPENDED", "INACTIVE", "EXPIRED"):
                raise HTTPException(
                    status_code=status.HTTP_401_UNAUTHORIZED,
                    detail=f"Account is {sec_u.account_status.lower()}. Please contact your security administrator.",
                )
            if sec_u.account_expires_at and sec_u.account_expires_at <= now:
                raise HTTPException(
                    status_code=status.HTTP_401_UNAUTHORIZED,
                    detail="User account has expired.",
                )
    except HTTPException:
        raise
    except SQLAlchemyError:
        db.rollback()

    return user
