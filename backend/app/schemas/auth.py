from datetime import datetime
from typing import Literal, Optional
from pydantic import BaseModel, ConfigDict, EmailStr, Field


class DeviceInfo(BaseModel):
    device_fingerprint: str = Field(..., min_length=8, max_length=255)
    device_name: str = Field(default="Web Browser", max_length=180)
    browser: Optional[str] = Field(default=None, max_length=120)
    os: Optional[str] = Field(default=None, max_length=120)


class LoginRequest(BaseModel):
    # Accepts either email address or unique username for enterprise sign-in
    email: str = Field(..., min_length=2, max_length=180)
    password: str = Field(..., min_length=1, max_length=128)
    device: DeviceInfo


class VerifyOtpRequest(BaseModel):
    session_token: str = Field(..., min_length=16, max_length=128)
    otp_code: str = Field(..., min_length=6, max_length=16)
    method: Literal["EMAIL_OTP", "TOTP", "RECOVERY_CODE"] = "EMAIL_OTP"
    trust_device: bool = True


class ResendOtpRequest(BaseModel):
    session_token: str = Field(..., min_length=16, max_length=128)


class RefreshTokenRequest(BaseModel):
    refresh_token: str = Field(..., min_length=20)


class LogoutRequest(BaseModel):
    refresh_token: Optional[str] = None


class UserProfile(BaseModel):
    user_no: int
    full_name: str
    email: EmailStr
    phone: Optional[str] = None
    role: str
    avatar_url: Optional[str] = None
    company_no: int
    last_login_at: Optional[datetime] = None

    model_config = ConfigDict(from_attributes=True)


class AuthTokenResponse(BaseModel):
    status: str = "AUTHENTICATED"
    trusted_device: bool = True
    access_token: str
    refresh_token: str
    token_type: str = "bearer"
    must_change_password: bool = False
    password_expired: bool = False
    user: UserProfile


class OtpChallengeResponse(BaseModel):
    status: str = "OTP_REQUIRED"
    message: str
    session_token: str
    masked_email: str
    expires_in_seconds: int
    mfa_methods: list[str] = Field(default_factory=lambda: ["EMAIL_OTP"])
    preferred_method: str = "EMAIL_OTP"


class TrustedDeviceOut(BaseModel):
    device_no: int
    device_fingerprint: str
    device_name: str
    browser: Optional[str] = None
    os: Optional[str] = None
    ip_address: Optional[str] = None
    is_trusted: int
    trusted_at: Optional[datetime] = None
    last_login_at: Optional[datetime] = None
    created_at: Optional[datetime] = None

    model_config = ConfigDict(from_attributes=True)
