import hashlib
import hmac
import secrets
import time
import uuid
from datetime import datetime, timedelta, timezone
from typing import Optional
from urllib.parse import urlencode

from jose import JWTError, jwt
from passlib.context import CryptContext

from app.core.config import settings

pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")


def hash_password(password: str) -> str:
    return pwd_context.hash(password)


def verify_password(plain_password: str, hashed_password: str) -> bool:
    return pwd_context.verify(plain_password, hashed_password)


def generate_otp(length: int = 6) -> str:
    return "".join(str(secrets.randbelow(10)) for _ in range(length))


def hash_otp(otp: str, salt: str) -> str:
    return hashlib.sha256(f"{salt}:{otp}".encode("utf-8")).hexdigest()


def verify_otp_hash(otp: str, salt: str, stored_hash: str) -> bool:
    candidate = hash_otp(otp, salt)
    return secrets.compare_digest(candidate, stored_hash)


def mask_email(email: str) -> str:
    if "@" not in email:
        return email
    local, domain = email.split("@", 1)
    if len(local) <= 2:
        masked_local = local[0] + "*"
    else:
        masked_local = local[:2] + "*" * max(2, len(local) - 2)
    return f"{masked_local}@{domain}"


def create_access_token(
    subject: str,
    user_id: int,
    company_no: int = 1,
    role: str = "admin",
    expires_delta: Optional[timedelta] = None,
) -> str:
    now = datetime.now(timezone.utc)
    expire = now + (expires_delta or timedelta(minutes=settings.ACCESS_TOKEN_EXPIRE_MINUTES))
    payload = {
        "sub": subject,
        "uid": user_id,
        "company_no": company_no,
        "role": role,
        "type": "access",
        "jti": uuid.uuid4().hex,
        "iat": int(now.timestamp()),
        "exp": expire,
    }
    return jwt.encode(payload, settings.SECRET_KEY, algorithm=settings.ALGORITHM)


def create_refresh_token(subject: str, user_id: int, company_no: int = 1) -> str:
    now = datetime.now(timezone.utc)
    expire = now + timedelta(days=settings.REFRESH_TOKEN_EXPIRE_DAYS)
    payload = {
        "sub": subject,
        "uid": user_id,
        "company_no": company_no,
        "type": "refresh",
        "jti": uuid.uuid4().hex,
        "iat": int(now.timestamp()),
        "exp": expire,
    }
    return jwt.encode(payload, settings.SECRET_KEY, algorithm=settings.ALGORITHM)


def decode_token(token: str) -> Optional[dict]:
    try:
        return jwt.decode(token, settings.SECRET_KEY, algorithms=[settings.ALGORITHM])
    except JWTError:
        return None


def _compute_attachment_sig(company_no: int, stored_name: str, exp: int) -> str:
    msg = f"chat-att:{int(company_no)}:{stored_name}:{int(exp)}".encode("utf-8")
    return hmac.new(settings.SECRET_KEY.encode("utf-8"), msg, hashlib.sha256).hexdigest()


def sign_chat_attachment_url(
    company_no: int,
    stored_name: str,
    ttl_seconds: int | None = None,
) -> str:
    """Produces a short-lived HMAC-SHA256 signed URL so Bearer JWTs never leak into <img> or download URLs."""
    ttl = ttl_seconds if ttl_seconds is not None else settings.ATTACHMENT_URL_EXPIRE_SECONDS
    exp = int(time.time()) + max(60, int(ttl))
    sig = _compute_attachment_sig(company_no, stored_name, exp)
    qs = urlencode({"exp": exp, "sig": sig})
    return f"{settings.API_V1_PREFIX}/chat/attachments/{int(company_no)}/{stored_name}?{qs}"


def verify_chat_attachment_signature(
    company_no: int,
    stored_name: str,
    exp: int | None,
    sig: str | None,
) -> bool:
    if not exp or not sig or exp < int(time.time()):
        return False
    expected = _compute_attachment_sig(company_no, stored_name, exp)
    return hmac.compare_digest(expected, sig)
