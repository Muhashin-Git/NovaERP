import base64
import hashlib
import hmac
import secrets
import struct
import time
import uuid
from datetime import datetime, timedelta, timezone
from typing import Optional
from urllib.parse import quote, urlencode

from jose import JWTError, jwt
from passlib.context import CryptContext

from app.core.config import settings

# Argon2id is the primary password hashing algorithm; bcrypt is retained as a
# deprecated scheme solely to transparently verify and upgrade legacy hashes.
pwd_context = CryptContext(
    schemes=["argon2", "bcrypt"],
    default="argon2",
    deprecated="auto",
)


def hash_password(password: str) -> str:
    return pwd_context.hash(password)


def verify_password(plain_password: str, hashed_password: str) -> bool:
    try:
        return pwd_context.verify(plain_password, hashed_password)
    except Exception:
        return False


def password_needs_rehash(hashed_password: str) -> bool:
    try:
        return pwd_context.needs_update(hashed_password)
    except Exception:
        return False


# ---------------------------------------------------------------------------
# Email OTP & Recovery Codes
# ---------------------------------------------------------------------------


def generate_otp(length: int = 6) -> str:
    return "".join(str(secrets.randbelow(10)) for _ in range(length))


def hash_otp(otp: str, salt: str) -> str:
    return hashlib.sha256(f"{salt}:{otp}".encode("utf-8")).hexdigest()


def verify_otp_hash(otp: str, salt: str, stored_hash: str) -> bool:
    candidate = hash_otp(otp, salt)
    return secrets.compare_digest(candidate, stored_hash)


def generate_recovery_codes(count: int = 8) -> list[str]:
    codes: list[str] = []
    for _ in range(count):
        raw = secrets.token_hex(4).upper()
        codes.append(f"{raw[:4]}-{raw[4:]}")
    return codes


def hash_recovery_code(code: str) -> str:
    cleaned = code.strip().upper().replace(" ", "")
    return hmac.new(
        settings.SECRET_KEY.encode("utf-8"),
        f"recovery:{cleaned}".encode("utf-8"),
        hashlib.sha256,
    ).hexdigest()


# ---------------------------------------------------------------------------
# RFC 6238 TOTP (Authenticator App MFA)
# ---------------------------------------------------------------------------


def generate_totp_secret(num_bytes: int = 20) -> str:
    return base64.b32encode(secrets.token_bytes(num_bytes)).decode("ascii").rstrip("=")


def _totp_at(secret_b32: str, counter: int, digits: int = 6) -> str:
    padded = secret_b32.strip().upper()
    padded += "=" * ((8 - len(padded) % 8) % 8)
    key = base64.b32decode(padded, casefold=True)
    msg = struct.pack(">Q", counter)
    digest = hmac.new(key, msg, hashlib.sha1).digest()
    offset = digest[-1] & 0x0F
    code_int = struct.unpack(">I", digest[offset : offset + 4])[0] & 0x7FFFFFFF
    return str(code_int % (10**digits)).zfill(digits)


def generate_totp_code(secret_b32: str, for_time: int | None = None, step: int = 30, digits: int = 6) -> str:
    ts = int(time.time()) if for_time is None else int(for_time)
    return _totp_at(secret_b32, ts // step, digits=digits)


def verify_totp_code(
    secret_b32: str,
    code: str,
    *,
    for_time: int | None = None,
    step: int = 30,
    digits: int = 6,
    valid_window: int = 1,
) -> bool:
    cleaned = (code or "").strip().replace(" ", "")
    if not cleaned.isdigit() or len(cleaned) != digits:
        return False
    ts = int(time.time()) if for_time is None else int(for_time)
    counter = ts // step
    for delta in range(-valid_window, valid_window + 1):
        try:
            expected = _totp_at(secret_b32, counter + delta, digits=digits)
        except Exception:
            return False
        if secrets.compare_digest(cleaned, expected):
            return True
    return False


def build_totp_uri(secret_b32: str, account_name: str, issuer: str = "NovaERP") -> str:
    label = f"{quote(issuer)}:{quote(account_name)}"
    qs = urlencode({"secret": secret_b32, "issuer": issuer, "algorithm": "SHA1", "digits": 6, "period": 30})
    return f"otpauth://totp/{label}?{qs}"


# ---------------------------------------------------------------------------
# Helpers & JWT Lifecycle
# ---------------------------------------------------------------------------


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
    session_id: Optional[str] = None,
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
    if session_id:
        payload["sid"] = session_id
    return jwt.encode(payload, settings.SECRET_KEY, algorithm=settings.ALGORITHM)


def create_refresh_token(
    subject: str,
    user_id: int,
    company_no: int = 1,
    session_id: Optional[str] = None,
) -> str:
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
    if session_id:
        payload["sid"] = session_id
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
