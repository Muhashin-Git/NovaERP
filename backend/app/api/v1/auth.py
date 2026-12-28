import secrets
from datetime import datetime, timedelta
from typing import Union
from fastapi import APIRouter, Depends, HTTPException, Request, status
from sqlalchemy.orm import Session

from app.api.deps import get_current_user, get_token_payload
from app.core.config import settings
from app.core.database import get_db
from app.core.email_service import send_otp_email
from app.core.rate_limit import rate_limiter, token_revocation_store
from app.core.ws_manager import ws_manager
from app.core.security import (
    create_access_token,
    create_refresh_token,
    decode_token,
    generate_otp,
    hash_otp,
    mask_email,
    verify_otp_hash,
    verify_password,
)
from app.models.auth import AuthOtpCode, User, UserTrustedDevice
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


def _issue_auth_response(user: User, trusted_device: bool = True) -> AuthTokenResponse:
    access_token = create_access_token(
        subject=user.email,
        user_id=user.user_no,
        company_no=user.company_no,
        role=user.role,
    )
    refresh_token = create_refresh_token(
        subject=user.email,
        user_id=user.user_no,
        company_no=user.company_no,
    )
    return AuthTokenResponse(
        status="AUTHENTICATED",
        trusted_device=trusted_device,
        access_token=access_token,
        refresh_token=refresh_token,
        user=UserProfile.model_validate(user),
    )


@router.post("/login", response_model=Union[AuthTokenResponse, OtpChallengeResponse])
def login(payload: LoginRequest, request: Request, db: Session = Depends(get_db)):
    client_ip = _get_client_ip(request)
    email = payload.email.lower().strip()

    # IP rate limit + per-account brute-force lockout
    rate_limiter.check(f"login:ip:{client_ip}", max_requests=15, window_seconds=300)
    rate_limiter.check_account_lockout(email, max_failures=5, lockout_seconds=900)

    user = db.query(User).filter(User.email == email, User.is_active == 1).first()
    if not user or not verify_password(payload.password, user.password_hash):
        rate_limiter.record_failed_login(email)
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid email or password.",
        )

    rate_limiter.clear_failed_logins(email)
    now = datetime.utcnow()
    user_agent = request.headers.get("user-agent", "")[:500]

    # Check if this device is already trusted in PostgreSQL
    trusted_device = (
        db.query(UserTrustedDevice)
        .filter(
            UserTrustedDevice.user_id == user.user_no,
            UserTrustedDevice.device_fingerprint == payload.device.device_fingerprint,
            UserTrustedDevice.is_trusted == 1,
            UserTrustedDevice.is_active == 1,
        )
        .first()
    )

    if trusted_device:
        trusted_device.last_login_at = now
        trusted_device.ip_address = client_ip
        trusted_device.user_agent = user_agent
        trusted_device.updated_by = user.user_no
        trusted_device.update_at = now
        user.last_login_at = now
        user.updated_by = user.user_no
        user.update_at = now
        db.commit()
        db.refresh(user)
        return _issue_auth_response(user, trusted_device=True)

    # New / unrecognized device -> Generate 6-digit OTP and deliver via Email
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
        purpose="DEVICE_LOGIN",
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

    try:
        send_otp_email(
            to_email=user.email,
            user_name=user.full_name,
            otp_code=otp_code,
            device_name=payload.device.device_name,
            ip_address=client_ip,
        )
    except Exception:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Unable to deliver verification email. Check email service configuration (note: Render Free blocks outbound SMTP ports 25/465/587; use RESEND_API_KEY over HTTPS).",
        )

    return OtpChallengeResponse(
        status="OTP_REQUIRED",
        message="New device detected. A 6-digit verification code has been sent to your email.",
        session_token=session_token,
        masked_email=mask_email(user.email),
        expires_in_seconds=settings.OTP_EXPIRE_MINUTES * 60,
    )


@router.post("/verify-otp", response_model=AuthTokenResponse)
def verify_otp(payload: VerifyOtpRequest, request: Request, db: Session = Depends(get_db)):
    client_ip = _get_client_ip(request)
    rate_limiter.check(f"verify:ip:{client_ip}", max_requests=20, window_seconds=300)

    now = datetime.utcnow()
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
            detail="OTP session is invalid or already used. Please sign in again.",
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

    if not verify_otp_hash(payload.otp_code.strip(), otp_record.otp_salt, otp_record.otp_hash):
        otp_record.attempts += 1
        otp_record.update_at = now
        db.commit()
        remaining = max(0, otp_record.max_attempts - otp_record.attempts)
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Invalid verification code. {remaining} attempt(s) remaining.",
        )

    user = db.query(User).filter(User.user_no == otp_record.user_id, User.is_active == 1).first()
    if not user:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="User not found.")

    otp_record.is_used = 1
    otp_record.verified_at = now
    otp_record.updated_by = user.user_no
    otp_record.update_at = now

    user_agent = request.headers.get("user-agent", "")[:500]

    if payload.trust_device:
        existing_device = (
            db.query(UserTrustedDevice)
            .filter(
                UserTrustedDevice.user_id == user.user_no,
                UserTrustedDevice.device_fingerprint == otp_record.device_fingerprint,
            )
            .first()
        )
        if existing_device:
            existing_device.is_active = 1
            existing_device.is_trusted = 1
            existing_device.device_name = otp_record.device_name or existing_device.device_name
            existing_device.browser = otp_record.browser
            existing_device.os = otp_record.os
            existing_device.ip_address = client_ip
            existing_device.user_agent = user_agent
            existing_device.trusted_at = now
            existing_device.last_login_at = now
            existing_device.updated_by = user.user_no
            existing_device.update_at = now
        else:
            db.add(
                UserTrustedDevice(
                    user_id=user.user_no,
                    device_fingerprint=otp_record.device_fingerprint,
                    device_name=otp_record.device_name or "Trusted Browser",
                    browser=otp_record.browser,
                    os=otp_record.os,
                    ip_address=client_ip,
                    user_agent=user_agent,
                    is_trusted=1,
                    trusted_at=now,
                    last_login_at=now,
                    created_by=user.user_no,
                    company_no=user.company_no,
                )
            )

    user.last_login_at = now
    user.updated_by = user.user_no
    user.update_at = now
    db.commit()
    db.refresh(user)

    return _issue_auth_response(user, trusted_device=payload.trust_device)


@router.post("/resend-otp", response_model=OtpChallengeResponse)
def resend_otp(payload: ResendOtpRequest, request: Request, db: Session = Depends(get_db)):
    client_ip = _get_client_ip(request)
    rate_limiter.check(f"resend:ip:{client_ip}", max_requests=6, window_seconds=300)

    now = datetime.utcnow()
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

    return OtpChallengeResponse(
        status="OTP_REQUIRED",
        message="A fresh 6-digit verification code has been sent to your email.",
        session_token=new_session_token,
        masked_email=mask_email(user.email),
        expires_in_seconds=settings.OTP_EXPIRE_MINUTES * 60,
    )


@router.post("/refresh", response_model=AuthTokenResponse)
def refresh_session(payload: RefreshTokenRequest, request: Request, db: Session = Depends(get_db)):
    client_ip = _get_client_ip(request)
    rate_limiter.check(f"refresh:ip:{client_ip}", max_requests=20, window_seconds=300)

    decoded = decode_token(payload.refresh_token)
    if not decoded or decoded.get("type") != "refresh":
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid or expired refresh token.",
        )

    if token_revocation_store.is_revoked(decoded.get("jti")):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Refresh token has been revoked. Please sign in again.",
        )

    user = db.query(User).filter(User.user_no == decoded.get("uid"), User.is_active == 1).first()
    if not user:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="User not found.")

    # Rotate refresh token by revoking the old jti
    if decoded.get("jti") and decoded.get("exp"):
        token_revocation_store.revoke(decoded["jti"], float(decoded["exp"]))

    return _issue_auth_response(user, trusted_device=True)


@router.post("/logout")
def logout(
    payload: LogoutRequest = LogoutRequest(),
    token_payload: dict = Depends(get_token_payload),
):
    if token_payload.get("jti") and token_payload.get("exp"):
        token_revocation_store.revoke(token_payload["jti"], float(token_payload["exp"]))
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

    now = datetime.utcnow()
    device.is_trusted = 0
    device.is_active = 0
    device.updated_by = current_user.user_no
    device.update_at = now
    db.commit()
    return {"message": "Device trust revoked. Next login from this device will require Email OTP."}


@router.post("/revoke-all-devices")
def revoke_all_trusted_devices(
    token_payload: dict = Depends(get_token_payload),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    now = datetime.utcnow()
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

    ws_manager.disconnect_user_sockets_sync(
        company_no=current_user.company_no,
        user_no=current_user.user_no,
        jti=None,
        reason="All trusted devices revoked",
    )

    return {"message": f"Revoked {updated} trusted device(s) and ended current session."}
