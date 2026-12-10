from datetime import datetime
from typing import Optional
from pydantic import BaseModel, EmailStr, Field


class DeviceInfo(BaseModel):
    device_fingerprint: str = Field(..., min_length=8, max_length=255)
    device_name: str = Field(default="Web Browser", max_length=180)
    browser: Optional[str] = Field(default=None, max_length=120)
    os: Optional[str] = Field(default=None, max_length=120)


class LoginRequest(BaseModel):
    email: EmailStr
    password: str = Field(..., min_length=1, max_length=128)
    device: DeviceInfo


class VerifyOtpRequest(BaseModel):
    session_token: str = Field(..., min_length=16, max_length=128)
    otp_code: str = Field(..., pattern=r"^\d{6}$")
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

    class Config:
        from_attributes = True


class AuthTokenResponse(BaseModel):
    status: str = "AUTHENTICATED"
    trusted_device: bool = True
    access_token: str
    refresh_token: str
    token_type: str = "bearer"
    user: UserProfile


class OtpChallengeResponse(BaseModel):
    status: str = "OTP_REQUIRED"
    message: str
    session_token: str
    masked_email: str
    expires_in_seconds: int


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

    class Config:
        from_attributes = True
