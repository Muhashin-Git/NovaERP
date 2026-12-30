import secrets
import uuid
from datetime import datetime, timedelta, timezone
from typing import Union

from fastapi import APIRouter, Depends, HTTPException, Request, status
from sqlalchemy.orm import Session

from app.api.deps import get_current_user, get_token_payload
from app.core.config import settings
from app.core.database import get_db
from app.core.email_service import send_otp_email
from app.core.rate_limit import rate_limiter, token_revocation_store
from app.core.security import (
    create_access_token,
    create_refresh_token,
    decode_token,
    generate_otp,
    hash_otp,
    hash_password,
    hash_recovery_code,
    mask_email,
    password_needs_rehash,
    verify_otp_hash,
    verify_password,
    verify_totp_code,
)
from app.core.ws_manager import ws_manager
from app.models.auth import AuthOtpCode, User, UserTrustedDevice
from app.models.user_access_control import SecMfaConfig, SecUser
from app.modules.user_access_control.services import sessions as uac_sessions
from app.modules.user_access_control.services.audit import record_audit
from app.schemas.auth import (
    AuthTokenResponse,
    LoginRequest,
    LogoutRequest,
    OtpChallengeResponse,
    RefreshTokenRequest,
    ResendOtpRequest,
    TrustedDeviceOut,
    UserProfile,
    VerifyOtpRequest,
)

router = APIRouter(prefix="/auth", tags=["Authentication & Security"])


def _get_client_ip(request: Request) -> str:
    forwarded = request.headers.get("x-forwarded-for")
    if forwarded:
        return forwarded.split(",")[0].strip()
    return request.client.host if request.client else "127.0.0.1"


def _find_user_by_identifier(db: Session, identifier: str) -> User | None:
    ident = identifier.strip().lower()
    user = db.query(User).filter(User.email == ident).first()
    if user:
        return user
    sec_u = db.query(SecUser).filter(SecUser.username == ident).first()
    if sec_u:
        return db.query(User).filter(User.user_no == sec_u.user_no).first()
    return None


def _issue_auth_response(
    user: User,
    *,
    trusted_device: bool = True,
    must_change_password: bool = False,
    password_expired: bool = False,
    session_id: str | None = None,
) -> AuthTokenResponse:
    sid = session_id or str(uuid.uuid4())
    access_token = create_access_token(
        subject=user.email,
        user_id=user.user_no,
        company_no=user.company_no,
        role=user.role,
        session_id=sid,
    )
    refresh_token = create_refresh_token(
        subject=user.email,
        user_id=user.user_no,
        company_no=user.company_no,
        session_id=sid,
    )
    return AuthTokenResponse(
        status="AUTHENTICATED",
        trusted_device=trusted_device,
        access_token=access_token,
        refresh_token=refresh_token,
        must_change_password=must_change_password,
        password_expired=password_expired,
        user=UserProfile.model_validate(user),
    )


def _user_mfa_methods(db: Session, user: User) -> tuple[list[str], str, SecMfaConfig | None]:
    cfg = db.query(SecMfaConfig).filter(SecMfaConfig.user_no == user.user_no, SecMfaConfig.is_active == 1).first()
    methods: list[str] = []
    if cfg:
        if cfg.totp_enabled and cfg.totp_secret:
            methods.append("TOTP")
        if cfg.email_otp_enabled:
            methods.append("EMAIL_OTP")
        if cfg.recovery_codes_hash:
            methods.append("RECOVERY_CODE")
        preferred = cfg.preferred_method if cfg.preferred_method in methods else (methods[0] if methods else "EMAIL_OTP")
    else:
        methods = ["EMAIL_OTP"]
        preferred = "EMAIL_OTP"
    if not methods:
        methods = ["EMAIL_OTP"]
    return methods, preferred, cfg


@router.post("/login", response_model=Union[AuthTokenResponse, OtpChallengeResponse])
def login(payload: LoginRequest, request: Request, db: Session = Depends(get_db)):
    client_ip = _get_client_ip(request)
    identifier = payload.email.lower().strip()
    user_agent = request.headers.get("user-agent", "")[:500]

    # IP rate limit + per-account brute-force lockout
    rate_limiter.check(f"login:ip:{client_ip}", max_requests=25, window_seconds=300)
    user = _find_user_by_identifier(db, identifier)
    lockout_key = user.email if user else identifier
    policy = uac_sessions.get_policy(db, user.company_no) if user else None
    max_fails = policy.max_failed_attempts if policy else 5
    lock_mins = policy.lockout_minutes if policy else 15
    rate_limiter.check_account_lockout(lockout_key, max_failures=max_fails, lockout_seconds=lock_mins * 60)

    if not user or user.is_active != 1 or (user.role or "").lower() == "bot" or not verify_password(payload.password, user.password_hash):
        rate_limiter.record_failed_login(lockout_key)
        uac_sessions.record_login_event(
            db,
            email=user.email if user else identifier,
            event_type="LOGIN_FAILED",
            user=user,
            ip_address=client_ip,
            user_agent=user_agent,
            device_name=payload.device.device_name,
            browser=payload.device.browser,
            os_name=payload.device.os,
            reason="Invalid username/email or password",
        )
        uac_sessions.record_failed_attempt_db(
            db,
            user=user,
            identifier=identifier,
            ip_address=client_ip,
            device_info=payload.device.device_name,
            max_failures=max_fails,
            lockout_minutes=lock_mins,
        )
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid username/email or password.",
        )

    try:
        must_change_password, password_expired = uac_sessions.enforce_account_status(db, user)
    except HTTPException as exc:
        uac_sessions.record_login_event(
            db,
            email=user.email,
            event_type="LOGIN_BLOCKED",
            user=user,
            ip_address=client_ip,
            user_agent=user_agent,
            device_name=payload.device.device_name,
            browser=payload.device.browser,
            os_name=payload.device.os,
            reason=str(exc.detail),
        )
        raise

    # Transparently upgrade legacy bcrypt password hashes to Argon2id on valid sign-in
    if password_needs_rehash(user.password_hash):
        user.password_hash = hash_password(payload.password)

    rate_limiter.clear_failed_logins(lockout_key)
    uac_sessions.reset_failed_attempts_db(db, user, client_ip)
    now = datetime.now(timezone.utc).replace(tzinfo=None)

    mfa_methods, preferred_method, mfa_cfg = _user_mfa_methods(db, user)
    force_totp = bool(mfa_cfg and mfa_cfg.totp_enabled and mfa_cfg.totp_secret and policy and policy.mfa_mode == "ALWAYS")

    # Check if this device is already trusted (and within policy TTL)
    trusted_device = None
    if not force_totp and not (policy and policy.mfa_mode == "ALWAYS"):
        candidate = (
            db.query(UserTrustedDevice)
            .filter(
                UserTrustedDevice.user_id == user.user_no,
                UserTrustedDevice.device_fingerprint == payload.device.device_fingerprint,
                UserTrustedDevice.is_trusted == 1,
                UserTrustedDevice.is_active == 1,
            )
            .first()
        )
        if candidate:
            trust_days = policy.device_trust_days if policy else 30
            anchor = candidate.trusted_at or candidate.created_at or now
            if (now - anchor).days <= trust_days:
                trusted_device = candidate

    if trusted_device:
        uac_sessions.sync_trusted_device(
            db,
            user=user,
            device_fingerprint=payload.device.device_fingerprint,
            device_name=payload.device.device_name,
            browser=payload.device.browser,
            os_name=payload.device.os,
            ip_address=client_ip,
            user_agent=user_agent,
            verified_method="EMAIL_OTP",
            trust_days=policy.device_trust_days if policy else 30,
        )
        user.last_login_at = now
        user.updated_by = user.user_no
        user.update_at = now
        db.commit()
        db.refresh(user)
        sid = str(uuid.uuid4())
        resp = _issue_auth_response(
            user,
            trusted_device=True,
            must_change_password=must_change_password,
            password_expired=password_expired,
            session_id=sid,
        )
        uac_sessions.open_session(
            db,
            user=user,
            access_token=resp.access_token,
            refresh_token=resp.refresh_token,
            ip_address=client_ip,
            user_agent=user_agent,
            device_name=payload.device.device_name,
            browser=payload.device.browser,
            os_name=payload.device.os,
            device_fingerprint=payload.device.device_fingerprint,
            session_id=sid,
        )
        uac_sessions.record_login_event(
            db,
            email=user.email,
            event_type="LOGIN_SUCCESS",
            user=user,
            ip_address=client_ip,
            user_agent=user_agent,
            device_name=payload.device.device_name,
            browser=payload.device.browser,
            os_name=payload.device.os,
            reason="Trusted device sign-in",
        )
        return resp

    # New / unrecognized device or MFA ALWAYS -> Create MFA challenge session
    otp_code = generate_otp(6)
    otp_salt = secrets.token_hex(16)
    session_token = secrets.token_urlsafe(32)
    expires_at = now + timedelta(minutes=settings.OTP_EXPIRE_MINUTES)

    db.query(AuthOtpCode).filter(
        AuthOtpCode.user_id == user.user_no,
        AuthOtpCode.device_fingerprint == payload.device.device_fingerprint,
        AuthOtpCode.is_used == 0,
    ).update({"is_used": 1, "update_at": now})

    otp_record = AuthOtpCode(
        user_id=user.user_no,
        session_token=session_token,
        email=user.email,
        otp_hash=hash_otp(otp_code, otp_salt),
        otp_salt=otp_salt,
        purpose="MFA_CHALLENGE" if "TOTP" in mfa_methods else "DEVICE_LOGIN",
        device_fingerprint=payload.device.device_fingerprint,
        device_name=payload.device.device_name,
        browser=payload.device.browser,
        os=payload.device.os,
        ip_address=client_ip,
        attempts=0,
        max_attempts=settings.OTP_MAX_ATTEMPTS,
        is_used=0,
        expires_at=expires_at,
        created_by=user.user_no,
        company_no=user.company_no,
    )
    db.add(otp_record)
    db.commit()

    # Send Email OTP if EMAIL_OTP is preferred or TOTP is not enrolled
    if preferred_method == "EMAIL_OTP" or "TOTP" not in mfa_methods:
        try:
            send_otp_email(
                to_email=user.email,
                user_name=user.full_name,
                otp_code=otp_code,
                device_name=payload.device.device_name,
                ip_address=client_ip,
            )
        except Exception:
            if "TOTP" not in mfa_methods:
                raise HTTPException(
                    status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
                    detail="Unable to deliver verification email. Check email service configuration (note: Render Free blocks outbound SMTP ports 25/465/587; use RESEND_API_KEY over HTTPS).",
                )

    uac_sessions.record_login_event(
        db,
        email=user.email,
        event_type="MFA_CHALLENGE" if "TOTP" in mfa_methods else "OTP_CHALLENGE",
        user=user,
        ip_address=client_ip,
        user_agent=user_agent,
        device_name=payload.device.device_name,
        browser=payload.device.browser,
        os_name=payload.device.os,
        mfa_method=preferred_method,
        reason="MFA verification required",
    )

    challenge_msg = (
        "Enter the 6-digit code from your authenticator app or email."
        if "TOTP" in mfa_methods
        else "New device detected. A 6-digit verification code has been sent to your email."
    )
    return OtpChallengeResponse(
        status="OTP_REQUIRED",
        message=challenge_msg,
        session_token=session_token,
        masked_email=mask_email(user.email),
        expires_in_seconds=settings.OTP_EXPIRE_MINUTES * 60,
        mfa_methods=mfa_methods,
        preferred_method=preferred_method,
    )


@router.post("/verify-otp", response_model=AuthTokenResponse)
def verify_otp(payload: VerifyOtpRequest, request: Request, db: Session = Depends(get_db)):
    client_ip = _get_client_ip(request)
    rate_limiter.check(f"verify:ip:{client_ip}", max_requests=25, window_seconds=300)

    now = datetime.now(timezone.utc).replace(tzinfo=None)
    otp_record = (
        db.query(AuthOtpCode)
        .filter(
            AuthOtpCode.session_token == payload.session_token,
            AuthOtpCode.is_active == 1,
        )
        .first()
    )

    if not otp_record or otp_record.is_used == 1:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Verification session is invalid or already used. Please sign in again.",
        )

    if otp_record.expires_at < now:
        otp_record.is_used = 1
        otp_record.update_at = now
        db.commit()
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Verification code has expired. Please request a new code.",
        )

    if otp_record.attempts >= otp_record.max_attempts:
        otp_record.is_used = 1
        otp_record.update_at = now
        db.commit()
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail="Maximum verification attempts exceeded. Please sign in again.",
        )

    user = db.query(User).filter(User.user_no == otp_record.user_id, User.is_active == 1).first()
    if not user:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="User not found.")

    mfa_cfg = db.query(SecMfaConfig).filter(SecMfaConfig.user_no == user.user_no, SecMfaConfig.is_active == 1).first()
    code_input = payload.otp_code.strip()
    verified = False
    used_method = payload.method

    if payload.method == "TOTP":
        if not (mfa_cfg and mfa_cfg.totp_enabled and mfa_cfg.totp_secret):
            raise HTTPException(status_code=400, detail="Authenticator App (TOTP) is not configured for this account.")
        verified = verify_totp_code(mfa_cfg.totp_secret, code_input)
    elif payload.method == "RECOVERY_CODE":
        if not (mfa_cfg and mfa_cfg.recovery_codes_hash):
            raise HTTPException(status_code=400, detail="No recovery codes available for this account.")
        digest = hash_recovery_code(code_input)
        stored = list(mfa_cfg.recovery_codes_hash or [])
        if digest in stored:
            stored.remove(digest)
            mfa_cfg.recovery_codes_hash = stored
            verified = True
    else:
        verified = verify_otp_hash(code_input, otp_record.otp_salt, otp_record.otp_hash)
        # Convenience fallback: if user entered a valid TOTP code on the default form
        if not verified and mfa_cfg and mfa_cfg.totp_enabled and mfa_cfg.totp_secret:
            if verify_totp_code(mfa_cfg.totp_secret, code_input):
                verified = True
                used_method = "TOTP"

    if not verified:
        otp_record.attempts += 1
        otp_record.update_at = now
        db.commit()
        remaining = max(0, otp_record.max_attempts - otp_record.attempts)
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Invalid verification code. {remaining} attempt(s) remaining.",
        )

    must_change_password, password_expired = uac_sessions.enforce_account_status(db, user)

    otp_record.is_used = 1
    otp_record.verified_at = now
    otp_record.updated_by = user.user_no
    otp_record.update_at = now
    if mfa_cfg:
        mfa_cfg.last_verified_at = now

    user_agent = request.headers.get("user-agent", "")[:500]
    policy = uac_sessions.get_policy(db, user.company_no)

    if payload.trust_device:
        uac_sessions.sync_trusted_device(
            db,
            user=user,
            device_fingerprint=otp_record.device_fingerprint,
            device_name=otp_record.device_name or "Trusted Browser",
            browser=otp_record.browser,
            os_name=otp_record.os,
            ip_address=client_ip,
            user_agent=user_agent,
            verified_method="TOTP" if used_method == "TOTP" else "EMAIL_OTP",
            trust_days=policy.device_trust_days if policy else 30,
        )

    user.last_login_at = now
    user.updated_by = user.user_no
    user.update_at = now
    uac_sessions.reset_failed_attempts_db(db, user, client_ip)
    db.commit()
    db.refresh(user)

    sid = str(uuid.uuid4())
    resp = _issue_auth_response(
        user,
        trusted_device=payload.trust_device,
        must_change_password=must_change_password,
        password_expired=password_expired,
        session_id=sid,
    )
    uac_sessions.open_session(
        db,
        user=user,
        access_token=resp.access_token,
        refresh_token=resp.refresh_token,
        ip_address=client_ip,
        user_agent=user_agent,
        device_name=otp_record.device_name,
        browser=otp_record.browser,
        os_name=otp_record.os,
        device_fingerprint=otp_record.device_fingerprint,
        session_id=sid,
    )
    uac_sessions.record_login_event(
        db,
        email=user.email,
        event_type="TOTP_VERIFIED" if used_method == "TOTP" else "OTP_VERIFIED",
        user=user,
        ip_address=client_ip,
        user_agent=user_agent,
        device_name=otp_record.device_name,
        browser=otp_record.browser,
        os_name=otp_record.os,
        mfa_method=used_method,
        reason=f"MFA verified ({used_method})",
    )
    return resp


@router.post("/resend-otp", response_model=OtpChallengeResponse)
def resend_otp(payload: ResendOtpRequest, request: Request, db: Session = Depends(get_db)):
    client_ip = _get_client_ip(request)
    rate_limiter.check(f"resend:ip:{client_ip}", max_requests=6, window_seconds=300)

    now = datetime.now(timezone.utc).replace(tzinfo=None)
    old_otp = (
        db.query(AuthOtpCode)
        .filter(AuthOtpCode.session_token == payload.session_token, AuthOtpCode.is_active == 1)
        .first()
    )
    if not old_otp:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="OTP session not found. Please log in again.",
        )

    if old_otp.created_at and (now - old_otp.created_at).total_seconds() < settings.OTP_RESEND_COOLDOWN_SECONDS:
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail=f"Please wait {settings.OTP_RESEND_COOLDOWN_SECONDS} seconds before requesting another code.",
        )

    user = db.query(User).filter(User.user_no == old_otp.user_id, User.is_active == 1).first()
    if not user:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="User not found.")

    old_otp.is_used = 1
    old_otp.update_at = now

    otp_code = generate_otp(6)
    otp_salt = secrets.token_hex(16)
    new_session_token = secrets.token_urlsafe(32)

    new_otp = AuthOtpCode(
        user_id=user.user_no,
        session_token=new_session_token,
        email=user.email,
        otp_hash=hash_otp(otp_code, otp_salt),
        otp_salt=otp_salt,
        purpose="DEVICE_LOGIN",
        device_fingerprint=old_otp.device_fingerprint,
        device_name=old_otp.device_name,
        browser=old_otp.browser,
        os=old_otp.os,
        ip_address=client_ip,
        attempts=0,
        max_attempts=settings.OTP_MAX_ATTEMPTS,
        is_used=0,
        expires_at=now + timedelta(minutes=settings.OTP_EXPIRE_MINUTES),
        created_by=user.user_no,
        company_no=user.company_no,
    )
    db.add(new_otp)
    db.commit()

    try:
        send_otp_email(
            to_email=user.email,
            user_name=user.full_name,
            otp_code=otp_code,
            device_name=old_otp.device_name or "Web Browser",
            ip_address=client_ip,
        )
    except Exception:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Unable to deliver verification email. Check email service configuration (note: Render Free blocks outbound SMTP ports 25/465/587; use RESEND_API_KEY over HTTPS).",
        )

    mfa_methods, preferred_method, _ = _user_mfa_methods(db, user)
    return OtpChallengeResponse(
        status="OTP_REQUIRED",
        message="A fresh 6-digit verification code has been sent to your email.",
        session_token=new_session_token,
        masked_email=mask_email(user.email),
        expires_in_seconds=settings.OTP_EXPIRE_MINUTES * 60,
        mfa_methods=mfa_methods,
        preferred_method=preferred_method,
    )


@router.post("/refresh", response_model=AuthTokenResponse)
def refresh_session(payload: RefreshTokenRequest, request: Request, db: Session = Depends(get_db)):
    client_ip = _get_client_ip(request)
    rate_limiter.check(f"refresh:ip:{client_ip}", max_requests=30, window_seconds=300)

    decoded = decode_token(payload.refresh_token)
    if not decoded or decoded.get("type") != "refresh":
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid or expired refresh token.",
        )

    is_mem_revoked = token_revocation_store.is_revoked(decoded.get("jti"))
    is_db_revoked = uac_sessions.is_session_revoked(db, decoded.get("jti"))
    if is_mem_revoked or is_db_revoked:
        # Refresh token replay/reuse detection -> revoke all sessions + security alert
        uac_sessions.handle_refresh_reuse_if_detected(
            db,
            user_no=decoded.get("uid"),
            company_no=int(decoded.get("company_no") or 1),
            refresh_jti=decoded.get("jti"),
            ip_address=client_ip,
        )
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Refresh token has been revoked. All active sessions were closed for safety.",
        )

    user = db.query(User).filter(User.user_no == decoded.get("uid"), User.is_active == 1).first()
    if not user or (user.role or "").lower() == "bot":
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="User not found.")

    must_change_password, password_expired = uac_sessions.enforce_account_status(db, user)

    # Rotate refresh token by revoking the old jti
    if decoded.get("jti") and decoded.get("exp"):
        token_revocation_store.revoke(decoded["jti"], float(decoded["exp"]))

    resp = _issue_auth_response(
        user,
        trusted_device=True,
        must_change_password=must_change_password,
        password_expired=password_expired,
        session_id=decoded.get("sid"),
    )
    uac_sessions.rotate_session(
        db,
        old_refresh_jti=decoded.get("jti"),
        access_token=resp.access_token,
        refresh_token=resp.refresh_token,
        ip_address=client_ip,
    )
    return resp


@router.post("/logout")
def logout(
    request: Request,
    payload: LogoutRequest = LogoutRequest(),
    token_payload: dict = Depends(get_token_payload),
    db: Session = Depends(get_db),
):
    client_ip = _get_client_ip(request)
    if token_payload.get("jti") and token_payload.get("exp"):
        token_revocation_store.revoke(token_payload["jti"], float(token_payload["exp"]))
        uac_sessions.close_session(db, access_jti=str(token_payload["jti"]), reason="Signed out")
        user = db.query(User).filter(User.user_no == token_payload.get("uid")).first()
        uac_sessions.record_login_event(
            db,
            email=str(token_payload.get("sub") or ""),
            event_type="LOGOUT",
            user=user,
            ip_address=client_ip,
            user_agent=request.headers.get("user-agent", ""),
            reason="User signed out",
        )
        if user:
            record_audit(
                db,
                actor=user,
                company_no=user.company_no,
                action="USER_LOGOUT",
                resource="auth.logout",
                record_id=user.user_no,
                ip_address=client_ip,
                module_code="AUTH",
            )
            db.commit()
        if token_payload.get("uid") and token_payload.get("company_no"):
            ws_manager.disconnect_user_sockets_sync(
                company_no=int(token_payload["company_no"]),
                user_no=int(token_payload["uid"]),
                jti=str(token_payload["jti"]),
                reason="Signed out",
            )

    if payload.refresh_token:
        ref = decode_token(payload.refresh_token)
        if ref and ref.get("jti") and ref.get("exp"):
            token_revocation_store.revoke(ref["jti"], float(ref["exp"]))

    return {"message": "Signed out and session token revoked."}


@router.get("/me", response_model=UserProfile)
def get_me(current_user: User = Depends(get_current_user)):
    return current_user


@router.get("/devices", response_model=list[TrustedDeviceOut])
def list_trusted_devices(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return (
        db.query(UserTrustedDevice)
        .filter(
            UserTrustedDevice.user_id == current_user.user_no,
            UserTrustedDevice.is_active == 1,
            UserTrustedDevice.is_trusted == 1,
        )
        .order_by(UserTrustedDevice.last_login_at.desc())
        .all()
    )


@router.delete("/devices/{device_no}")
def revoke_trusted_device(
    device_no: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    device = (
        db.query(UserTrustedDevice)
        .filter(
            UserTrustedDevice.device_no == device_no,
            UserTrustedDevice.user_id == current_user.user_no,
            UserTrustedDevice.is_active == 1,
        )
        .first()
    )
    if not device:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Trusted device not found.")

    now = datetime.now(timezone.utc).replace(tzinfo=None)
    device.is_trusted = 0
    device.is_active = 0
    device.updated_by = current_user.user_no
    device.update_at = now
    db.commit()
    return {"message": "Device trust revoked. Next login from this device will require verification."}


@router.post("/revoke-all-devices")
def revoke_all_trusted_devices(
    token_payload: dict = Depends(get_token_payload),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    now = datetime.now(timezone.utc).replace(tzinfo=None)
    updated = (
        db.query(UserTrustedDevice)
        .filter(
            UserTrustedDevice.user_id == current_user.user_no,
            UserTrustedDevice.is_active == 1,
        )
        .update(
            {
                "is_trusted": 0,
                "is_active": 0,
                "updated_by": current_user.user_no,
                "update_at": now,
            }
        )
    )
    db.commit()

    if token_payload.get("jti") and token_payload.get("exp"):
        token_revocation_store.revoke(token_payload["jti"], float(token_payload["exp"]))
    uac_sessions.close_all_sessions(db, user_no=current_user.user_no, reason="All trusted devices revoked")
    db.commit()

    ws_manager.disconnect_user_sockets_sync(
        company_no=current_user.company_no,
        user_no=current_user.user_no,
        jti=None,
        reason="All trusted devices revoked",
    )

    return {"message": f"Revoked {updated} trusted device(s) and ended current session."}
