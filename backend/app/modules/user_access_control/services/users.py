"""Identity lifecycle, user access assignment, sessions & trusted devices."""

from __future__ import annotations

import re
from datetime import timedelta
from pathlib import Path
from typing import Any
from uuid import uuid4

from fastapi import HTTPException, UploadFile, status
from sqlalchemy import or_
from sqlalchemy.orm import Session

from app.core.config import settings

from app.core.rate_limit import rate_limiter
from app.core.security import hash_password, verify_password
from app.core.ws_manager import ws_manager
from app.models.auth import Company, User, UserTrustedDevice
from app.models.material_management import HRDeptInfo
from app.models.user_access_control import (
    SecAccessPolicy,
    SecMfaConfig,
    SecPasswordHistory,
    SecPermission,
    SecRole,
    SecUser,
    SecUserOrganization,
    SecUserRole,
    SecUserScope,
    SecUserSession,
)
from app.modules.user_access_control.constants import LEGACY_SUPERUSER_TAG, SUPER_ADMIN_ROLE
from app.modules.user_access_control.schemas import (
    KpiCard,
    ListResponse,
    PasswordChangeIn,
    PasswordResetIn,
    UserAccessIn,
    UserCreate,
    UserStatusIn,
    UserUpdate,
)
from app.modules.user_access_control.services.audit import record_audit
from app.modules.user_access_control.services.authorization import (
    invalidate_access_cache,
    resolve_effective_access,
)
from app.modules.user_access_control.services.common import (
    company_users,
    flag,
    get_or_404,
    iso,
    stamp,
    utcnow,
)
from app.modules.user_access_control.services.monitoring import record_security_event
from app.modules.user_access_control.services.sessions import close_all_sessions, ensure_sec_user, get_policy, terminate_session

AVATAR_UPLOAD_ROOT = Path(__file__).resolve().parents[4] / "uploads" / "avatars"
MAX_AVATAR_BYTES = 5 * 1024 * 1024  # 5 MB
_AVATAR_FILENAME_RE = re.compile(r"^[a-f0-9]{16,64}\.(png|jpg|jpeg|webp|gif)$")
_ALLOWED_AVATAR_MIMES: dict[str, str] = {
    "image/png": "png",
    "image/jpeg": "jpg",
    "image/webp": "webp",
    "image/gif": "gif",
}


def _detect_image_ext(content: bytes) -> str | None:
    if content.startswith(b"\x89PNG\r\n\x1a\n"):
        return "png"
    if content.startswith(b"\xff\xd8\xff"):
        return "jpg"
    if len(content) >= 12 and content[:4] == b"RIFF" and content[8:12] == b"WEBP":
        return "webp"
    if content.startswith((b"GIF87a", b"GIF89a")):
        return "gif"
    return None


def normalize_avatar_url(avatar_url: str | None) -> str | None:
    if not avatar_url:
        return None
    cleaned = avatar_url.strip()
    if not cleaned:
        return None
    prefix = f"{settings.API_V1_PREFIX}/user-access-control/avatars/"
    if not cleaned.startswith(prefix):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid avatar URL. Please upload an image file.",
        )
    parts = cleaned[len(prefix) :].split("/")
    if len(parts) != 2 or not parts[0].isdigit() or not _AVATAR_FILENAME_RE.match(parts[1]):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Malformed avatar image path.",
        )
    return cleaned


async def save_user_avatar(company_no: int, file: UploadFile) -> dict[str, str]:
    content = await file.read(MAX_AVATAR_BYTES + 1)
    if not content:
        raise HTTPException(status_code=400, detail="Uploaded image file is empty.")
    if len(content) > MAX_AVATAR_BYTES:
        raise HTTPException(status_code=413, detail="Avatar image must be 5 MB or smaller.")

    detected_ext = _detect_image_ext(content)
    mime_ext = _ALLOWED_AVATAR_MIMES.get((file.content_type or "").lower())
    if not detected_ext:
        raise HTTPException(
            status_code=400,
            detail="Unsupported image format. Please upload a PNG, JPG, WEBP, or GIF image.",
        )
    ext = mime_ext if mime_ext == detected_ext else detected_ext
    stored_name = f"{uuid4().hex}.{ext}"

    target_dir = (AVATAR_UPLOAD_ROOT / str(int(company_no))).resolve()
    target_dir.mkdir(parents=True, exist_ok=True)
    target_path = (target_dir / stored_name).resolve()
    if target_path.parent != target_dir:
        raise HTTPException(status_code=400, detail="Invalid upload path.")
    target_path.write_bytes(content)

    return {
        "avatar_url": f"{settings.API_V1_PREFIX}/user-access-control/avatars/{int(company_no)}/{stored_name}",
        "filename": stored_name,
    }


def resolve_avatar_file(company_no: int, filename: str) -> Path:
    if not _AVATAR_FILENAME_RE.match(filename or ""):
        raise HTTPException(status_code=404, detail="Avatar not found.")
    base_dir = (AVATAR_UPLOAD_ROOT / str(int(company_no))).resolve()
    file_path = (base_dir / filename).resolve()
    if file_path.parent != base_dir or not file_path.is_file():
        raise HTTPException(status_code=404, detail="Avatar not found.")
    return file_path


def update_my_avatar(db: Session, actor: User, avatar_url: str | None, ip: str | None) -> dict[str, Any]:
    clean_url = normalize_avatar_url(avatar_url)
    before = {"avatar_url": actor.avatar_url}
    actor.avatar_url = clean_url
    stamp(actor, actor, created=False)
    record_audit(
        db,
        actor=actor,
        company_no=actor.company_no,
        action="AVATAR_UPDATED",
        resource="uac.me",
        record_id=actor.user_no,
        ip_address=ip,
        before=before,
        after={"avatar_url": clean_url},
    )
    db.commit()
    return {"avatar_url": clean_url}


def _get_password_policy(db: Session, company_no: int) -> dict[str, Any]:
    pol_row = (
        db.query(SecAccessPolicy)
        .filter(
            SecAccessPolicy.company_no == company_no,
            SecAccessPolicy.policy_type == "PASSWORD_POLICY",
            SecAccessPolicy.is_active == 1,
        )
        .first()
    )
    cfg = dict(pol_row.config_json or {}) if pol_row else {}
    return {
        "min_password_length": int(cfg.get("min_password_length", 12)),
        "require_uppercase": bool(cfg.get("require_uppercase", True)),
        "require_lowercase": bool(cfg.get("require_lowercase", True)),
        "require_digit": bool(cfg.get("require_digit", True)),
        "require_symbol": bool(cfg.get("require_symbol", True)),
        "password_history_count": int(cfg.get("password_history_count", 5)),
        "password_expiry_days": int(cfg.get("password_expiry_days", 90)),
    }


def validate_password_against_policy(
    db: Session, company_no: int, password: str, *, user_no: int | None = None
) -> None:
    pol = _get_password_policy(db, company_no)
    min_len = pol["min_password_length"]
    if len(password) < min_len:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Password must be at least {min_len} characters long.",
        )
    missing: list[str] = []
    if pol["require_uppercase"] and not re.search(r"[A-Z]", password):
        missing.append("an uppercase letter")
    if pol["require_lowercase"] and not re.search(r"[a-z]", password):
        missing.append("a lowercase letter")
    if pol["require_digit"] and not re.search(r"\d", password):
        missing.append("a digit")
    if pol["require_symbol"] and not re.search(r"[^A-Za-z0-9]", password):
        missing.append("a special symbol")
    if missing:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Password must include {', '.join(missing)}.",
        )

    # Password history reuse prevention
    history_limit = pol["password_history_count"]
    if user_no is not None and history_limit > 0:
        recent_hashes = (
            db.query(SecPasswordHistory.password_hash)
            .filter(SecPasswordHistory.user_no == user_no)
            .order_by(SecPasswordHistory.history_no.desc())
            .limit(history_limit)
            .all()
        )
        for (old_hash,) in recent_hashes:
            if verify_password(password, old_hash):
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail=f"Password cannot reuse any of your last {history_limit} password(s).",
                )


def _record_password_history(
    db: Session, *, user: User, actor_no: int | None, password_hash: str, reason: str
) -> None:
    db.add(
        SecPasswordHistory(
            user_no=user.user_no,
            password_hash=password_hash,
            changed_by=actor_no,
            change_reason=reason[:80],
            created_by=actor_no,
            company_no=user.company_no,
        )
    )


# ========================================================= User Directory ===


def list_users(db: Session, actor: User) -> ListResponse:
    cno = actor.company_no
    users = (
        db.query(User)
        .filter(User.company_no == cno, User.role != "bot")
        .order_by(User.user_no.asc())
        .all()
    )
    sec_users = {s.user_no: s for s in db.query(SecUser).filter(SecUser.company_no == cno).all()}
    depts_by_no = {d.dept_no: d.dept_name for d in db.query(HRDeptInfo).filter(HRDeptInfo.company_no == cno).all()}
    mfas = {m.user_no: m for m in db.query(SecMfaConfig).filter(SecMfaConfig.company_no == cno).all()}
    org_counts: dict[int, int] = {}
    for o in db.query(SecUserOrganization).filter(SecUserOrganization.company_no == cno, SecUserOrganization.is_active == 1).all():
        org_counts[o.user_no] = org_counts.get(o.user_no, 0) + 1
    roles_by_no = {r.role_no: r for r in db.query(SecRole).filter(SecRole.company_no == cno).all()}
    now = utcnow()
    user_roles: dict[int, list[dict[str, Any]]] = {}
    for ur in (
        db.query(SecUserRole)
        .filter(
            SecUserRole.company_no == cno,
            SecUserRole.is_active == 1,
            or_(SecUserRole.valid_until.is_(None), SecUserRole.valid_until > now),
        )
        .all()
    ):
        role = roles_by_no.get(ur.role_no)
        if role:
            user_roles.setdefault(ur.user_no, []).append(
                {
                    "user_role_no": ur.user_role_no,
                    "role_no": role.role_no,
                    "role_code": role.role_code,
                    "role_name": role.role_name,
                    "granted_via": ur.granted_via,
                    "valid_until": iso(ur.valid_until),
                }
            )
    scope_counts: dict[int, int] = {}
    for sc in db.query(SecUserScope).filter(SecUserScope.company_no == cno, SecUserScope.is_active == 1).all():
        scope_counts[sc.user_no] = scope_counts.get(sc.user_no, 0) + 1

    items = []
    for u in users:
        su = sec_users.get(u.user_no)
        mfa = mfas.get(u.user_no)
        acct_status = (su.account_status if su else None) or ("ACTIVE" if u.is_active == 1 else "SUSPENDED")
        if u.is_active != 1 and acct_status == "ACTIVE":
            acct_status = "INACTIVE"
        items.append(
            {
                "id": u.user_no,
                "user_no": u.user_no,
                "username": su.username if su else u.email.split("@", 1)[0],
                "full_name": u.full_name,
                "email": u.email,
                "phone": u.phone,
                "avatar_url": u.avatar_url,
                "employee_code": su.employee_code if su else None,
                "department_no": su.department_no if su else None,
                "department_name": depts_by_no.get(su.department_no) if (su and su.department_no) else None,
                "job_title": su.job_title if su else None,
                "legacy_role": u.role,
                "roles": user_roles.get(u.user_no, []),
                "scope_count": scope_counts.get(u.user_no, 0) + org_counts.get(u.user_no, 0),
                "account_status": acct_status,
                "status_reason": su.status_reason if su else None,
                "account_expires_at": iso(su.account_expires_at) if su else None,
                "locked_until": iso(su.locked_until) if su else None,
                "must_change_password": bool(su and su.must_change_password),
                "totp_enabled": bool(mfa and mfa.totp_enabled),
                "last_login_at": iso(u.last_login_at),
                "created_at": iso(u.created_at),
            }
        )

    return ListResponse(
        items=items,
        kpis=[
            KpiCard(label="Directory Users", value=str(len(items)), sub="Enterprise accounts", tone="indigo"),
            KpiCard(label="Active", value=str(sum(1 for i in items if i["account_status"] == "ACTIVE")), sub="Enabled for sign-in", tone="emerald"),
            KpiCard(label="Locked / Suspended", value=str(sum(1 for i in items if i["account_status"] != "ACTIVE")), sub="Blocked from sign-in", tone="rose"),
            KpiCard(label="No Role Assigned", value=str(sum(1 for i in items if not i["roles"])), sub="Needs role assignment", tone="amber"),
        ],
    )


def create_user(db: Session, actor: User, payload: UserCreate, ip: str | None) -> dict[str, Any]:
    cno = actor.company_no
    email = payload.email.lower().strip()
    username = (payload.username or email.split("@", 1)[0]).strip().lower()
    if db.query(User).filter(User.email == email).first():
        raise HTTPException(status_code=409, detail=f"Email '{email}' is already registered.")
    if db.query(SecUser).filter(SecUser.username == username).first():
        raise HTTPException(status_code=409, detail=f"Username '{username}' is already taken.")
    if payload.department_no:
        get_or_404(db, HRDeptInfo, payload.department_no, cno, "Department")

    validate_password_against_policy(db, cno, payload.password)
    pw_hash = hash_password(payload.password)
    now = utcnow()
    pwd_pol = _get_password_policy(db, cno)
    pwd_exp = now + timedelta(days=pwd_pol["password_expiry_days"]) if pwd_pol["password_expiry_days"] > 0 else None

    user = User(
        full_name=payload.full_name.strip(),
        email=email,
        phone=(payload.phone or "").strip() or None,
        avatar_url=normalize_avatar_url(payload.avatar_url),
        password_hash=pw_hash,
        role="user",
        is_active=1,
        created_by=actor.user_no,
        company_no=cno,
    )
    db.add(user)
    db.flush()

    db.add(
        SecUser(
            user_no=user.user_no,
            username=username,
            email=email,
            employee_code=(payload.employee_code or "").strip() or None,
            department_no=payload.department_no,
            job_title=(payload.job_title or "").strip() or None,
            account_status="ACTIVE",
            account_expires_at=payload.account_expires_at,
            must_change_password=flag(payload.must_change_password),
            password_changed_at=now,
            password_expires_at=pwd_exp,
            created_by=actor.user_no,
            company_no=cno,
        )
    )
    comp = db.query(Company).filter(Company.company_no == cno).first()
    db.add(
        SecUserOrganization(
            user_no=user.user_no,
            org_no=cno,
            org_name=comp.company_name if comp else "NovaERP",
            branch_code=(payload.branch_code or "HQ").upper(),
            branch_name=(payload.branch_name or "Headquarters").strip(),
            dept_no=payload.department_no,
            access_level="BRANCH",
            is_default=1,
            created_by=actor.user_no,
            company_no=cno,
        )
    )
    db.add(
        SecMfaConfig(
            user_no=user.user_no,
            email_otp_enabled=1,
            totp_enabled=0,
            preferred_method="EMAIL_OTP",
            created_by=actor.user_no,
            company_no=cno,
        )
    )
    _record_password_history(db, user=user, actor_no=actor.user_no, password_hash=pw_hash, reason="INITIAL_PASSWORD")
    record_audit(
        db,
        actor=actor,
        company_no=cno,
        action="USER_CREATED",
        resource="uac.user-information",
        record_id=user.user_no,
        ip_address=ip,
        after={"username": username, "full_name": user.full_name, "email": user.email, "branch_code": payload.branch_code},
    )
    db.commit()
    return {"id": user.user_no, "username": username, "email": user.email}


def update_user(db: Session, actor: User, user_no: int, payload: UserUpdate, ip: str | None) -> dict[str, Any]:
    cno = actor.company_no
    user = get_or_404(db, User, user_no, cno, "User")
    email = payload.email.lower().strip()
    if db.query(User).filter(User.email == email, User.user_no != user_no).first():
        raise HTTPException(status_code=409, detail=f"Email '{email}' is already in use.")
    sec_u = ensure_sec_user(db, user)
    if payload.username:
        uname = payload.username.strip().lower()
        if db.query(SecUser).filter(SecUser.username == uname, SecUser.user_no != user_no).first():
            raise HTTPException(status_code=409, detail=f"Username '{uname}' is already in use.")
        sec_u.username = uname
    if payload.department_no:
        get_or_404(db, HRDeptInfo, payload.department_no, cno, "Department")

    before = {
        "username": sec_u.username,
        "full_name": user.full_name,
        "email": user.email,
        "phone": user.phone,
        "avatar_url": user.avatar_url,
    }
    user.full_name = payload.full_name.strip()
    user.email = email
    user.phone = (payload.phone or "").strip() or None
    if "avatar_url" in payload.model_fields_set:
        user.avatar_url = normalize_avatar_url(payload.avatar_url)
    stamp(user, actor, created=False)

    sec_u.email = email
    if "account_expires_at" in payload.model_fields_set:
        sec_u.account_expires_at = payload.account_expires_at
    if "employee_code" in payload.model_fields_set:
        sec_u.employee_code = (payload.employee_code or "").strip() or None
    if "department_no" in payload.model_fields_set:
        sec_u.department_no = payload.department_no
    if "job_title" in payload.model_fields_set:
        sec_u.job_title = (payload.job_title or "").strip() or None
    stamp(sec_u, actor, created=False)

    record_audit(
        db,
        actor=actor,
        company_no=cno,
        action="USER_UPDATED",
        resource="uac.users",
        record_id=user_no,
        ip_address=ip,
        before=before,
        after={
            "username": sec_u.username,
            "full_name": user.full_name,
            "email": user.email,
            "phone": user.phone,
            "department_no": sec_u.department_no,
            "employee_code": sec_u.employee_code,
        },
    )
    db.commit()
    return {"id": user_no, "username": sec_u.username, "avatar_url": user.avatar_url}


def change_user_status(db: Session, actor: User, user_no: int, payload: UserStatusIn, ip: str | None) -> dict[str, Any]:
    cno = actor.company_no
    if user_no == actor.user_no and payload.action in ("SUSPEND", "LOCK", "DEACTIVATE"):
        raise HTTPException(status_code=400, detail="You cannot suspend, deactivate or lock your own active account.")
    user = get_or_404(db, User, user_no, cno, "User")
    sec_u = ensure_sec_user(db, user)
    before = {"account_status": sec_u.account_status, "is_active": user.is_active}

    revoked_sessions = 0
    if payload.action in ("ACTIVATE", "UNLOCK"):
        sec_u.account_status = "ACTIVE"
        sec_u.locked_until = None
        sec_u.failed_login_attempts = 0
        sec_u.status_reason = None
        sec_u.deleted_at = None
        if payload.account_expires_at is not None:
            sec_u.account_expires_at = payload.account_expires_at
        user.is_active = 1
        rate_limiter.clear_failed_logins(user.email)
    elif payload.action in ("SUSPEND", "DEACTIVATE"):
        reason = payload.reason or f"{payload.action.title()}d by administrator"
        sec_u.account_status = "INACTIVE" if payload.action == "DEACTIVATE" else "SUSPENDED"
        sec_u.locked_until = None
        sec_u.status_reason = reason
        user.is_active = 0
        revoked_sessions = close_all_sessions(db, user_no=user_no, reason=f"Account {payload.action.lower()}d")
    elif payload.action == "LOCK":
        policy = get_policy(db, cno)
        mins = policy.lockout_minutes
        until = utcnow() + timedelta(minutes=mins)
        sec_u.account_status = "LOCKED"
        sec_u.locked_until = until
        sec_u.status_reason = payload.reason or f"Locked for {mins}m by administrator"
        revoked_sessions = close_all_sessions(db, user_no=user_no, reason="Account locked")

    stamp(sec_u, actor, created=False)
    stamp(user, actor, created=False)
    invalidate_access_cache(cno, user_no)
    record_audit(
        db,
        actor=actor,
        company_no=cno,
        action=f"USER_{payload.action}",
        resource="uac.users",
        record_id=user_no,
        ip_address=ip,
        before=before,
        after={"account_status": sec_u.account_status, "reason": payload.reason, "revoked_sessions": revoked_sessions},
    )
    db.commit()
    return {"user_no": user_no, "account_status": sec_u.account_status, "revoked_sessions": revoked_sessions}


def admin_reset_password(db: Session, actor: User, user_no: int, payload: PasswordResetIn, ip: str | None) -> dict[str, Any]:
    cno = actor.company_no
    user = get_or_404(db, User, user_no, cno, "User")
    validate_password_against_policy(db, cno, payload.new_password, user_no=user_no)
    new_hash = hash_password(payload.new_password)
    now = utcnow()
    pwd_pol = _get_password_policy(db, cno)
    pwd_exp = now + timedelta(days=pwd_pol["password_expiry_days"]) if pwd_pol["password_expiry_days"] > 0 else None

    user.password_hash = new_hash
    stamp(user, actor, created=False)
    sec_u = ensure_sec_user(db, user)
    sec_u.must_change_password = flag(payload.must_change_password)
    sec_u.password_changed_at = now
    sec_u.password_expires_at = pwd_exp
    if sec_u.account_status == "LOCKED":
        sec_u.account_status, sec_u.locked_until, sec_u.status_reason, sec_u.failed_login_attempts = "ACTIVE", None, None, 0
    stamp(sec_u, actor, created=False)
    _record_password_history(db, user=user, actor_no=actor.user_no, password_hash=new_hash, reason="ADMIN_RESET")
    rate_limiter.clear_failed_logins(user.email)
    revoked = close_all_sessions(db, user_no=user_no, reason="Administrator password reset")
    record_audit(
        db,
        actor=actor,
        company_no=cno,
        action="PASSWORD_ADMIN_RESET",
        resource="uac.users",
        record_id=user_no,
        ip_address=ip,
        after={"must_change_password": payload.must_change_password, "revoked_sessions": revoked},
    )
    db.commit()
    return {"user_no": user_no, "revoked_sessions": revoked}


def self_change_password(db: Session, actor: User, payload: PasswordChangeIn, ip: str | None) -> dict[str, Any]:
    if not verify_password(payload.current_password, actor.password_hash):
        raise HTTPException(status_code=400, detail="Current password is incorrect.")
    if payload.current_password == payload.new_password:
        raise HTTPException(status_code=400, detail="New password must be different from current password.")
    validate_password_against_policy(db, actor.company_no, payload.new_password, user_no=actor.user_no)
    new_hash = hash_password(payload.new_password)
    now = utcnow()
    pwd_pol = _get_password_policy(db, actor.company_no)
    pwd_exp = now + timedelta(days=pwd_pol["password_expiry_days"]) if pwd_pol["password_expiry_days"] > 0 else None

    actor.password_hash = new_hash
    stamp(actor, actor, created=False)
    sec_u = ensure_sec_user(db, actor)
    sec_u.must_change_password = 0
    sec_u.password_changed_at = now
    sec_u.password_expires_at = pwd_exp
    stamp(sec_u, actor, created=False)
    _record_password_history(db, user=actor, actor_no=actor.user_no, password_hash=new_hash, reason="SELF_CHANGE")
    record_audit(
        db,
        actor=actor,
        company_no=actor.company_no,
        action="PASSWORD_CHANGED",
        resource="uac.me",
        record_id=actor.user_no,
        ip_address=ip,
    )
    db.commit()
    return {"message": "Password updated successfully."}


# =========================================== User Access Assignment =========


def get_user_access(db: Session, actor: User, user_no: int) -> dict[str, Any]:
    cno = actor.company_no
    user = get_or_404(db, User, user_no, cno, "User")
    roles = {r.role_no: r for r in db.query(SecRole).filter(SecRole.company_no == cno).all()}
    depts = {d.dept_no: d for d in db.query(HRDeptInfo).filter(HRDeptInfo.company_no == cno).all()}
    now = utcnow()
    assignments = (
        db.query(SecUserRole)
        .filter(
            SecUserRole.company_no == cno,
            SecUserRole.user_no == user_no,
            SecUserRole.is_active == 1,
            or_(SecUserRole.valid_until.is_(None), SecUserRole.valid_until > now),
        )
        .all()
    )
    scopes = (
        db.query(SecUserScope)
        .filter(SecUserScope.company_no == cno, SecUserScope.user_no == user_no, SecUserScope.is_active == 1)
        .all()
    )
    effective = resolve_effective_access(db, user)

    from app.modules.user_access_control.services.governance import evaluate_sod_for_roles

    sod_hits = evaluate_sod_for_roles(db, cno, [a.role_no for a in assignments])
    return {
        "user": {
            "user_no": user.user_no,
            "full_name": user.full_name,
            "email": user.email,
            "avatar_url": user.avatar_url,
            "is_superuser": effective.is_superuser,
        },
        "direct_role_nos": [a.role_no for a in assignments if a.granted_via == "DIRECT"],
        "assignments": [
            {
                "user_role_no": a.user_role_no,
                "role_no": a.role_no,
                "role_code": roles[a.role_no].role_code if a.role_no in roles else "",
                "role_name": roles[a.role_no].role_name if a.role_no in roles else f"#{a.role_no}",
                "granted_via": a.granted_via,
                "valid_until": iso(a.valid_until),
                "remarks": a.remarks,
            }
            for a in assignments
        ],
        "dept_nos": [s.dept_no for s in scopes],
        "scopes": [
            {
                "dept_no": s.dept_no,
                "dept_name": depts[s.dept_no].dept_name if s.dept_no in depts else f"Dept #{s.dept_no}",
                "dept_type": depts[s.dept_no].dept_type if s.dept_no in depts else None,
            }
            for s in scopes
        ],
        "effective_permissions": {k: sorted(v) for k, v in effective.permissions.items()},
        "sod_conflicts": sod_hits,
    }


def save_user_access(db: Session, actor: User, user_no: int, payload: UserAccessIn, ip: str | None) -> dict[str, Any]:
    from app.modules.user_access_control.services.governance import evaluate_sod_for_roles, sync_user_violations

    cno = actor.company_no
    user = get_or_404(db, User, user_no, cno, "User")
    actor_access = resolve_effective_access(db, actor)

    desired_roles = sorted(set(payload.role_nos))
    role_rows = db.query(SecRole).filter(SecRole.company_no == cno, SecRole.role_no.in_(desired_roles)).all() if desired_roles else []
    if len(role_rows) != len(desired_roles):
        raise HTTPException(status_code=400, detail="One or more selected roles do not exist.")
    if any(r.role_code == SUPER_ADMIN_ROLE for r in role_rows) and not actor_access.is_superuser:
        record_security_event(
            db,
            company_no=cno,
            event_type="PRIVILEGE_ESCALATION_ATTEMPT",
            severity="CRITICAL",
            summary=f"Non-superuser {actor.email} attempted to assign SUPER_ADMIN to user #{user_no}.",
            user=actor,
            ip_address=ip,
            details={"target_user_no": user_no, "attempted_role": SUPER_ADMIN_ROLE},
            commit=True,
        )
        raise HTTPException(status_code=403, detail="Only a Super Administrator may assign the Super Administrator role.")

    # Prevent removing the last Super Admin from themselves.
    if user.user_no == actor.user_no and (user.role or "").lower() != LEGACY_SUPERUSER_TAG:
        had_super = any(r["role_code"] == SUPER_ADMIN_ROLE for r in actor_access.roles)
        keeps_super = any(r.role_code == SUPER_ADMIN_ROLE for r in role_rows)
        if had_super and not keeps_super:
            raise HTTPException(status_code=400, detail="You cannot remove Super Administrator from yourself.")

    # SoD preventive check (combining desired DIRECT + active JIT roles).
    now = utcnow()
    jit_role_nos = [
        r[0]
        for r in db.query(SecUserRole.role_no)
        .filter(
            SecUserRole.company_no == cno,
            SecUserRole.user_no == user_no,
            SecUserRole.granted_via == "JIT",
            SecUserRole.is_active == 1,
            or_(SecUserRole.valid_until.is_(None), SecUserRole.valid_until > now),
        )
        .all()
    ]
    sod_hits = evaluate_sod_for_roles(db, cno, list(set(desired_roles) | set(jit_role_nos)))
    blockers = [h for h in sod_hits if h["enforcement"] == "BLOCK"]
    if blockers:
        summary = "; ".join(f"{b['rule_code']} ({b['rule_name']})" for b in blockers)
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f"Blocked by Segregation of Duties policy: {summary}",
        )

    # Validate dept scopes.
    desired_depts = sorted(set(payload.dept_nos))
    if desired_depts:
        found_depts = db.query(HRDeptInfo.dept_no).filter(HRDeptInfo.company_no == cno, HRDeptInfo.dept_no.in_(desired_depts)).count()
        if found_depts != len(desired_depts):
            raise HTTPException(status_code=400, detail="One or more selected stores/departments do not exist.")

    existing_direct = {
        ur.role_no: ur
        for ur in db.query(SecUserRole)
        .filter(SecUserRole.company_no == cno, SecUserRole.user_no == user_no, SecUserRole.granted_via == "DIRECT")
        .all()
    }
    before = {"role_nos": [r for r, row in existing_direct.items() if row.is_active == 1]}

    for rno, row in existing_direct.items():
        if rno not in desired_roles:
            row.is_active = 0
            stamp(row, actor, created=False)
    for rno in desired_roles:
        row = existing_direct.get(rno)
        if row is None:
            db.add(
                SecUserRole(
                    user_no=user_no,
                    role_no=rno,
                    granted_via="DIRECT",
                    valid_until=payload.valid_until,
                    remarks=payload.remarks,
                    created_by=actor.user_no,
                    company_no=cno,
                )
            )
        else:
            row.is_active = 1
            row.valid_until = payload.valid_until
            row.remarks = payload.remarks
            stamp(row, actor, created=False)

    existing_scopes = {
        s.dept_no: s
        for s in db.query(SecUserScope).filter(SecUserScope.company_no == cno, SecUserScope.user_no == user_no).all()
    }
    for dno, srow in existing_scopes.items():
        if dno not in desired_depts:
            db.delete(srow)
    for dno in desired_depts:
        if dno not in existing_scopes:
            db.add(SecUserScope(user_no=user_no, dept_no=dno, created_by=actor.user_no, company_no=cno))

    db.flush()
    warn_count = sync_user_violations(db, cno, user_no)
    invalidate_access_cache(cno, user_no)
    record_audit(
        db,
        actor=actor,
        company_no=cno,
        action="USER_ACCESS_UPDATED",
        resource="uac.user-access-assignment",
        record_id=user_no,
        ip_address=ip,
        before=before,
        after={"role_nos": desired_roles, "dept_nos": desired_depts, "sod_warnings": warn_count},
    )
    db.commit()
    return get_user_access(db, actor, user_no)


# ========================================= Active Sessions & Devices ========


def list_sessions(db: Session, actor: User) -> ListResponse:
    cno = actor.company_no
    users = company_users(db, cno)
    rows = (
        db.query(SecUserSession)
        .filter(SecUserSession.company_no == cno)
        .order_by(SecUserSession.revoked_at.is_(None).desc(), SecUserSession.last_seen_at.desc())
        .limit(200)
        .all()
    )
    items = []
    for s in rows:
        u = users.get(s.user_no)
        items.append(
            {
                "id": s.session_no,
                "session_id": s.session_id,
                "user_no": s.user_no,
                "user_name": u.full_name if u else f"User #{s.user_no}",
                "user_email": u.email if u else "",
                "device_name": s.device_name or "Web Browser",
                "ip_address": s.ip_address or "127.0.0.1",
                "last_seen_at": iso(s.last_seen_at or s.created_at),
                "expires_at": iso(s.expires_at),
                "revoked_at": iso(s.revoked_at),
                "revoke_reason": s.revoke_reason,
                "status": "ACTIVE" if s.revoked_at is None else "REVOKED",
            }
        )
    online = ws_manager.get_company_stats(cno).get("online_users", 0)
    return ListResponse(
        items=items,
        kpis=[
            KpiCard(label="Active Sessions", value=str(sum(1 for i in items if i["status"] == "ACTIVE")), sub="Open refresh sessions", tone="emerald"),
            KpiCard(label="Revoked", value=str(sum(1 for i in items if i["status"] != "ACTIVE")), sub="Signed out or terminated", tone="rose"),
            KpiCard(label="Live WebSockets", value=str(online), sub="Currently connected users", tone="sky"),
        ],
    )


def revoke_session_by_admin(db: Session, actor: User, session_no: int, ip: str | None) -> dict[str, Any]:
    session = get_or_404(db, SecUserSession, session_no, actor.company_no, "Session")
    if session.revoked_at is None:
        terminate_session(session, f"Terminated by {actor.email}")
    record_audit(
        db,
        actor=actor,
        company_no=actor.company_no,
        action="SESSION_TERMINATED",
        resource="uac.active-sessions",
        record_id=session.session_id,
        ip_address=ip,
        after={"target_user_no": session.user_no},
    )
    db.commit()
    return {"session_no": session_no}


def revoke_user_sessions_by_admin(db: Session, actor: User, user_no: int, ip: str | None) -> dict[str, Any]:
    get_or_404(db, User, user_no, actor.company_no, "User")
    count = close_all_sessions(db, user_no=user_no, reason=f"All sessions revoked by {actor.email}")
    record_audit(
        db,
        actor=actor,
        company_no=actor.company_no,
        action="USER_SESSIONS_REVOKED",
        resource="uac.active-sessions",
        record_id=user_no,
        ip_address=ip,
        after={"revoked_count": count},
    )
    db.commit()
    return {"user_no": user_no, "revoked_count": count}


def list_trusted_devices(db: Session, actor: User) -> ListResponse:
    cno = actor.company_no
    users = company_users(db, cno)
    rows = (
        db.query(UserTrustedDevice)
        .filter(UserTrustedDevice.company_no == cno)
        .order_by(UserTrustedDevice.is_trusted.desc(), UserTrustedDevice.last_login_at.desc())
        .limit(200)
        .all()
    )
    items = []
    for d in rows:
        u = users.get(d.user_id)
        trusted = d.is_active == 1 and d.is_trusted == 1
        items.append(
            {
                "id": d.device_no,
                "user_no": d.user_id,
                "user_name": u.full_name if u else f"User #{d.user_id}",
                "user_email": u.email if u else "",
                "device_name": d.device_name,
                "browser": d.browser,
                "os": d.os,
                "ip_address": d.ip_address or "127.0.0.1",
                "fingerprint_short": (d.device_fingerprint or "")[:16],
                "trusted_at": iso(d.trusted_at or d.created_at),
                "last_login_at": iso(d.last_login_at),
                "status": "TRUSTED" if trusted else "REVOKED",
            }
        )
    return ListResponse(
        items=items,
        kpis=[
            KpiCard(label="Trusted Endpoints", value=str(sum(1 for i in items if i["status"] == "TRUSTED")), sub="Verified via Email OTP", tone="emerald"),
            KpiCard(label="Revoked", value=str(sum(1 for i in items if i["status"] != "TRUSTED")), sub="Must re-verify on next login", tone="rose"),
            KpiCard(label="Total Recorded", value=str(len(items)), sub="Tenant-wide device registry", tone="indigo"),
        ],
    )


def revoke_device_by_admin(db: Session, actor: User, device_no: int, ip: str | None) -> dict[str, Any]:
    dev = get_or_404(db, UserTrustedDevice, device_no, actor.company_no, "Trusted device")
    dev.is_trusted = 0
    dev.is_active = 0
    stamp(dev, actor, created=False)
    record_audit(
        db,
        actor=actor,
        company_no=actor.company_no,
        action="DEVICE_REVOKED",
        resource="uac.sessions-devices",
        record_id=device_no,
        ip_address=ip,
        after={"user_no": dev.user_id, "device_name": dev.device_name},
    )
    db.commit()
    return {"device_no": device_no}


# ========================================================= Shared Lookups ===


def get_lookups(db: Session, actor: User) -> dict[str, Any]:
    cno = actor.company_no
    users = db.query(User).filter(User.company_no == cno, User.role != "bot").order_by(User.full_name).all()
    roles = db.query(SecRole).filter(SecRole.company_no == cno, SecRole.is_active == 1).order_by(SecRole.role_name).all()
    depts = db.query(HRDeptInfo).filter(HRDeptInfo.company_no == cno, HRDeptInfo.is_active == 1).order_by(HRDeptInfo.dept_name).all()
    perm_codes = [p[0] for p in db.query(SecPermission.perm_code).filter(SecPermission.company_no == cno, SecPermission.is_active == 1).order_by(SecPermission.perm_code).all()]
    return {
        "users": [
            {"user_no": u.user_no, "full_name": u.full_name, "email": u.email, "avatar_url": u.avatar_url}
            for u in users
        ],
        "roles": [{"role_no": r.role_no, "role_code": r.role_code, "role_name": r.role_name, "is_system": bool(r.is_system)} for r in roles],
        "departments": [{"dept_no": d.dept_no, "dept_name": d.dept_name, "dept_type": d.dept_type} for d in depts],
        "perm_codes": perm_codes,
    }
