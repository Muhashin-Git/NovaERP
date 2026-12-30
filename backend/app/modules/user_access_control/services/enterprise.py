"""Enterprise UAC services covering:
- User Organization & Branch Mapping + User Activity History
- Role Cloning & Role Assignment History
- User Permission Overrides & Permission Change History
- Application / Module / Menu / Role-Menu Hierarchy Management
- Organization & Data Access Policies (ABAC) + Unified Auth/Password/MFA Policies
- MFA Configuration (TOTP Authenticator App, Email OTP, Recovery Codes, Passkeys)
- Security Monitoring, Alerts, Data Change Log, Security Dashboard & Extended Reports
"""

from __future__ import annotations

from datetime import timedelta
from typing import Any

from fastapi import HTTPException, status
from sqlalchemy import or_
from sqlalchemy.orm import Session

from app.core.security import (
    build_totp_uri,
    generate_recovery_codes,
    generate_totp_secret,
    hash_recovery_code,
    verify_totp_code,
)
from app.models.auth import Company, User
from app.models.material_management import HRDeptInfo
from app.models.user_access_control import (
    SecAccessPolicy,
    SecAccessRequest,
    SecAuditLog,
    SecLoginHistory,
    SecMenuConfig,
    SecMfaConfig,
    SecPermission,
    SecRole,
    SecRoleMenu,
    SecRolePermission,
    SecSecurityEvent,
    SecSodViolation,
    SecUser,
    SecUserOrganization,
    SecUserPermission,
    SecUserSession,
)
from app.modules.user_access_control.constants import SUPER_ADMIN_ROLE
from app.modules.user_access_control.schemas import (
    AccessPolicyIn,
    KpiCard,
    ListResponse,
    MfaPreferencesIn,
    MfaTotpVerifyIn,
    PolicyConfigUpdateIn,
    RoleCloneIn,
    RoleMenuMappingIn,
    SecurityEventResolveIn,
    UserOrganizationIn,
    UserPermissionOverrideIn,
)
from app.modules.user_access_control.services.audit import record_audit, verify_chain
from app.modules.user_access_control.services.authorization import invalidate_access_cache
from app.modules.user_access_control.services.catalog import MODULE_LABELS
from app.modules.user_access_control.services.common import (
    company_users,
    flag,
    flush_or_conflict,
    get_or_404,
    iso,
    stamp,
    utcnow,
)


# ============================================== 1. User Org & Branch Mapping =


def list_user_organizations(db: Session, actor: User, user_no: int | None = None) -> ListResponse:
    cno = actor.company_no
    users = company_users(db, cno)
    depts = {d.dept_no: d.dept_name for d in db.query(HRDeptInfo).filter(HRDeptInfo.company_no == cno).all()}
    q = db.query(SecUserOrganization).filter(SecUserOrganization.company_no == cno, SecUserOrganization.is_active == 1)
    if user_no:
        q = q.filter(SecUserOrganization.user_no == user_no)
    rows = q.order_by(SecUserOrganization.user_no.asc(), SecUserOrganization.is_default.desc()).all()
    items = []
    for r in rows:
        u = users.get(r.user_no)
        items.append(
            {
                "id": r.user_org_no,
                "user_no": r.user_no,
                "user_name": u.full_name if u else f"User #{r.user_no}",
                "user_email": u.email if u else "",
                "org_no": r.org_no,
                "org_name": r.org_name or f"Organization #{r.org_no}",
                "branch_code": r.branch_code,
                "branch_name": r.branch_name,
                "dept_no": r.dept_no,
                "dept_name": depts.get(r.dept_no, "All Departments") if r.dept_no else "All Departments",
                "access_level": r.access_level,
                "is_default": bool(r.is_default),
                "valid_from": iso(r.valid_from),
                "valid_until": iso(r.valid_until),
                "status": "ACTIVE" if r.is_active else "INACTIVE",
            }
        )
    return ListResponse(
        items=items,
        kpis=[
            KpiCard(label="Mappings", value=str(len(items)), sub="Active org/branch assignments", tone="indigo"),
            KpiCard(label="Distinct Branches", value=str(len({i["branch_code"] for i in items})), sub="Isolated branch scopes", tone="emerald"),
            KpiCard(label="Mapped Users", value=str(len({i["user_no"] for i in items})), sub="With explicit data scope", tone="sky"),
        ],
    )


def save_user_organization(
    db: Session, actor: User, payload: UserOrganizationIn, mapping_no: int | None, ip: str | None
) -> dict[str, Any]:
    cno = actor.company_no
    get_or_404(db, User, payload.user_no, cno, "User")
    if payload.dept_no:
        get_or_404(db, HRDeptInfo, payload.dept_no, cno, "Department")

    comp = db.query(Company).filter(Company.company_no == payload.org_no).first()
    org_name = payload.org_name or (comp.company_name if comp else f"Organization #{payload.org_no}")

    if payload.is_default:
        db.query(SecUserOrganization).filter(
            SecUserOrganization.company_no == cno,
            SecUserOrganization.user_no == payload.user_no,
        ).update({"is_default": 0})

    before = None
    if mapping_no is None:
        row = SecUserOrganization()
        stamp(row, actor, created=True)
        db.add(row)
    else:
        row = get_or_404(db, SecUserOrganization, mapping_no, cno, "Organization mapping")
        before = {"org_no": row.org_no, "branch_code": row.branch_code, "dept_no": row.dept_no, "access_level": row.access_level}
        stamp(row, actor, created=False)

    row.user_no = payload.user_no
    row.org_no = payload.org_no
    row.org_name = org_name
    row.branch_code = payload.branch_code
    row.branch_name = payload.branch_name
    row.dept_no = payload.dept_no
    row.access_level = payload.access_level
    row.is_default = flag(payload.is_default)
    row.valid_from = payload.valid_from
    row.valid_until = payload.valid_until
    row.is_active = 1
    flush_or_conflict(db, "User organization/branch mapping")

    invalidate_access_cache(cno, payload.user_no)
    record_audit(
        db,
        actor=actor,
        company_no=cno,
        action="USER_ORG_MAPPING_SAVED",
        resource="uac.user-org-branch-mapping",
        record_id=row.user_org_no,
        ip_address=ip,
        before=before,
        after=payload.model_dump(mode="json"),
    )
    db.commit()
    return {"id": row.user_org_no}


def delete_user_organization(db: Session, actor: User, mapping_no: int, ip: str | None) -> None:
    row = get_or_404(db, SecUserOrganization, mapping_no, actor.company_no, "Organization mapping")
    target_user = row.user_no
    snap = {"user_no": row.user_no, "org_no": row.org_no, "branch_code": row.branch_code}
    db.delete(row)
    invalidate_access_cache(actor.company_no, target_user)
    record_audit(
        db,
        actor=actor,
        company_no=actor.company_no,
        action="USER_ORG_MAPPING_DELETED",
        resource="uac.user-org-branch-mapping",
        record_id=mapping_no,
        ip_address=ip,
        before=snap,
    )
    db.commit()


def get_user_activity_history(db: Session, actor: User, user_no: int) -> dict[str, Any]:
    cno = actor.company_no
    user = get_or_404(db, User, user_no, cno, "User")
    logins = (
        db.query(SecLoginHistory)
        .filter(SecLoginHistory.company_no == cno, SecLoginHistory.user_no == user_no)
        .order_by(SecLoginHistory.history_no.desc())
        .limit(50)
        .all()
    )
    audits = (
        db.query(SecAuditLog)
        .filter(
            SecAuditLog.company_no == cno,
            or_(SecAuditLog.actor_user_no == user_no, SecAuditLog.record_id == str(user_no)),
        )
        .order_by(SecAuditLog.audit_no.desc())
        .limit(50)
        .all()
    )
    return {
        "user": {"user_no": user.user_no, "full_name": user.full_name, "email": user.email},
        "logins": [
            {
                "id": l.history_no,
                "timestamp": iso(l.created_at),
                "event_type": l.event_type,
                "success": bool(l.success),
                "mfa_method": l.mfa_method,
                "ip_address": l.ip_address,
                "device_name": l.device_name,
                "failure_reason": l.failure_reason,
            }
            for l in logins
        ],
        "audits": [
            {
                "id": a.audit_no,
                "timestamp": iso(a.created_at),
                "action": a.action,
                "resource": a.resource,
                "outcome": a.outcome,
                "ip_address": a.ip_address,
            }
            for a in audits
        ],
    }


# ============================================== 2. Role Cloning & Overrides ==


def clone_role(db: Session, actor: User, source_role_no: int, payload: RoleCloneIn, ip: str | None) -> dict[str, Any]:
    cno = actor.company_no
    src = get_or_404(db, SecRole, source_role_no, cno, "Source role")
    if src.role_code == SUPER_ADMIN_ROLE:
        raise HTTPException(status_code=400, detail="Super Administrator cannot be cloned.")
    if not src.is_clonable:
        raise HTTPException(status_code=400, detail="This role is marked non-clonable.")

    cloned = SecRole(
        role_code=payload.new_role_code,
        role_name=payload.new_role_name.strip(),
        description=payload.description or f"Cloned from {src.role_name}",
        parent_role_no=src.parent_role_no,
        is_system=0,
        role_level=src.role_level,
        is_clonable=1,
        cloned_from_role_no=src.role_no,
        is_active=1,
    )
    stamp(cloned, actor, created=True)
    db.add(cloned)
    flush_or_conflict(db, f"Role '{payload.new_role_code}'")

    # Copy role permissions
    src_grants = db.query(SecRolePermission).filter(SecRolePermission.role_no == src.role_no).all()
    for g in src_grants:
        db.add(
            SecRolePermission(
                role_no=cloned.role_no,
                perm_no=g.perm_no,
                actions=list(g.actions or []),
                effect=g.effect,
                is_active=g.is_active,
                created_by=actor.user_no,
                company_no=cno,
            )
        )
    # Copy role menu mappings
    src_menus = db.query(SecRoleMenu).filter(SecRoleMenu.role_no == src.role_no).all()
    for m in src_menus:
        db.add(
            SecRoleMenu(
                role_no=cloned.role_no,
                menu_no=m.menu_no,
                can_view=m.can_view,
                is_restricted=m.is_restricted,
                is_active=m.is_active,
                created_by=actor.user_no,
                company_no=cno,
            )
        )

    invalidate_access_cache(cno)
    record_audit(
        db,
        actor=actor,
        company_no=cno,
        action="ROLE_CLONED",
        resource="uac.role-setup",
        record_id=cloned.role_no,
        ip_address=ip,
        after={
            "source_role_code": src.role_code,
            "new_role_code": cloned.role_code,
            "copied_permissions": len(src_grants),
            "copied_menus": len(src_menus),
        },
    )
    db.commit()
    return {"id": cloned.role_no, "copied_permissions": len(src_grants), "copied_menus": len(src_menus)}


def list_user_permissions(db: Session, actor: User, user_no: int | None = None) -> ListResponse:
    cno = actor.company_no
    users = company_users(db, cno)
    perms = {p.perm_no: p for p in db.query(SecPermission).filter(SecPermission.company_no == cno).all()}
    q = db.query(SecUserPermission).filter(SecUserPermission.company_no == cno)
    if user_no:
        q = q.filter(SecUserPermission.user_no == user_no)
    rows = q.order_by(SecUserPermission.user_perm_no.desc()).all()
    now = utcnow()
    items = []
    for r in rows:
        u = users.get(r.user_no)
        p = perms.get(r.perm_no)
        expired = bool(r.valid_until and r.valid_until <= now)
        items.append(
            {
                "id": r.user_perm_no,
                "user_no": r.user_no,
                "user_name": u.full_name if u else f"User #{r.user_no}",
                "user_email": u.email if u else "",
                "perm_no": r.perm_no,
                "perm_code": p.perm_code if p else f"#{r.perm_no}",
                "resource_name": p.resource_name if p else f"Permission #{r.perm_no}",
                "module_code": p.module_code if p else "",
                "actions": list(r.actions or []),
                "actions_label": " · ".join(r.actions or []) or "ALL (Deny All)",
                "effect": r.effect,
                "valid_from": iso(r.valid_from),
                "valid_until": iso(r.valid_until),
                "reason": r.reason,
                "status": "EXPIRED" if expired else ("ACTIVE" if r.is_active else "INACTIVE"),
            }
        )
    return ListResponse(
        items=items,
        kpis=[
            KpiCard(label="User Overrides", value=str(len(items)), sub="Direct user-level grants & blocks", tone="indigo"),
            KpiCard(label="Explicit DENY", value=str(sum(1 for i in items if i["effect"] == "DENY")), sub="Overrides role grants", tone="rose"),
            KpiCard(label="Explicit ALLOW", value=str(sum(1 for i in items if i["effect"] == "ALLOW")), sub="Targeted exceptions", tone="emerald"),
        ],
    )


def save_user_permission(
    db: Session, actor: User, payload: UserPermissionOverrideIn, ip: str | None
) -> dict[str, Any]:
    cno = actor.company_no
    get_or_404(db, User, payload.user_no, cno, "User")
    perm = get_or_404(db, SecPermission, payload.perm_no, cno, "Permission")

    row = (
        db.query(SecUserPermission)
        .filter(
            SecUserPermission.company_no == cno,
            SecUserPermission.user_no == payload.user_no,
            SecUserPermission.perm_no == payload.perm_no,
            SecUserPermission.effect == payload.effect,
        )
        .first()
    )
    before = None
    if row is None:
        row = SecUserPermission(
            user_no=payload.user_no,
            perm_no=payload.perm_no,
            effect=payload.effect,
        )
        stamp(row, actor, created=True)
        db.add(row)
    else:
        before = {"actions": row.actions, "effect": row.effect, "valid_until": iso(row.valid_until)}
        stamp(row, actor, created=False)

    row.actions = sorted(set(payload.actions))
    row.valid_from = payload.valid_from
    row.valid_until = payload.valid_until
    row.reason = payload.reason
    row.is_active = 1
    db.flush()

    invalidate_access_cache(cno, payload.user_no)
    record_audit(
        db,
        actor=actor,
        company_no=cno,
        action="USER_PERMISSION_OVERRIDE_SAVED",
        resource="uac.user-permission-override",
        record_id=row.user_perm_no,
        ip_address=ip,
        before=before,
        after={"user_no": payload.user_no, "perm_code": perm.perm_code, "effect": payload.effect, "actions": row.actions},
    )
    db.commit()
    return {"id": row.user_perm_no}


def delete_user_permission(db: Session, actor: User, override_no: int, ip: str | None) -> None:
    row = get_or_404(db, SecUserPermission, override_no, actor.company_no, "User permission override")
    target_user = row.user_no
    snap = {"user_no": row.user_no, "perm_no": row.perm_no, "effect": row.effect, "actions": row.actions}
    db.delete(row)
    invalidate_access_cache(actor.company_no, target_user)
    record_audit(
        db,
        actor=actor,
        company_no=actor.company_no,
        action="USER_PERMISSION_OVERRIDE_DELETED",
        resource="uac.user-permission-override",
        record_id=override_no,
        ip_address=ip,
        before=snap,
    )
    db.commit()


# ========================================== 3. Role-Menu Restrictions =======


def get_role_menu_mapping(db: Session, actor: User, role_no: int) -> dict[str, Any]:
    cno = actor.company_no
    role = get_or_404(db, SecRole, role_no, cno, "Role")
    menus = (
        db.query(SecMenuConfig)
        .filter(SecMenuConfig.company_no == cno, SecMenuConfig.is_active == 1)
        .order_by(SecMenuConfig.sort_order, SecMenuConfig.menu_no)
        .all()
    )
    existing = {
        rm.menu_no: rm
        for rm in db.query(SecRoleMenu)
        .filter(SecRoleMenu.company_no == cno, SecRoleMenu.role_no == role_no)
        .all()
    }
    return {
        "role": {"role_no": role.role_no, "role_code": role.role_code, "role_name": role.role_name},
        "menus": [
            {
                "menu_no": m.menu_no,
                "menu_code": f"{m.module_code.lower()}.{m.slug}",
                "menu_name": m.display_label,
                "menu_type": "SCREEN",
                "module_name": MODULE_LABELS.get(m.module_code, m.module_code),
                "route_path": m.route_path,
                "perm_code": m.perm_code,
                "can_view": bool(existing[m.menu_no].can_view) if m.menu_no in existing else True,
                "is_restricted": bool(existing[m.menu_no].is_restricted) if m.menu_no in existing else False,
            }
            for m in menus
        ],
    }


def save_role_menu_mapping(
    db: Session, actor: User, role_no: int, payload: RoleMenuMappingIn, ip: str | None
) -> dict[str, Any]:
    cno = actor.company_no
    role = get_or_404(db, SecRole, role_no, cno, "Role")
    existing = {
        rm.menu_no: rm
        for rm in db.query(SecRoleMenu)
        .filter(SecRoleMenu.company_no == cno, SecRoleMenu.role_no == role_no)
        .all()
    }
    updated = 0
    for entry in payload.entries:
        row = existing.get(entry.menu_no)
        if row is None:
            row = SecRoleMenu(
                role_no=role_no,
                menu_no=entry.menu_no,
                can_view=flag(entry.can_view),
                is_restricted=flag(entry.is_restricted),
            )
            stamp(row, actor, created=True)
            db.add(row)
            updated += 1
        else:
            row.can_view = flag(entry.can_view)
            row.is_restricted = flag(entry.is_restricted)
            row.is_active = 1
            stamp(row, actor, created=False)
            updated += 1
    invalidate_access_cache(cno)
    record_audit(
        db,
        actor=actor,
        company_no=cno,
        action="ROLE_MENU_MAPPING_SAVED",
        resource="uac.role-menu-mapping",
        record_id=role_no,
        ip_address=ip,
        after={"role_code": role.role_code, "updated_menus": updated},
    )
    db.commit()
    return {"role_no": role_no, "updated": updated}


# =================================== 4 & 5. Policies (ABAC, Auth, Pwd, MFA) ==


def list_access_policies(db: Session, actor: User, policy_type: str | None = None) -> ListResponse:
    cno = actor.company_no
    q = db.query(SecAccessPolicy).filter(SecAccessPolicy.company_no == cno)
    if policy_type:
        q = q.filter(SecAccessPolicy.policy_type == policy_type)
    rows = q.order_by(SecAccessPolicy.priority.asc(), SecAccessPolicy.policy_no.asc()).all()
    items = [
        {
            "id": p.policy_no,
            "policy_code": p.policy_code,
            "policy_name": p.policy_name,
            "policy_type": p.policy_type,
            "description": p.description,
            "config_json": dict(p.config_json or {}),
            "is_enforced": bool(p.is_enforced),
            "priority": p.priority,
            "is_active": bool(p.is_active),
            "status": "ENFORCED" if (p.is_enforced and p.is_active) else "DISABLED",
            "updated_at": iso(p.update_at or p.created_at),
        }
        for p in rows
    ]
    return ListResponse(
        items=items,
        kpis=[
            KpiCard(label="Access Policies", value=str(len(items)), sub="Auth, password & ABAC rules", tone="indigo"),
            KpiCard(label="Enforced", value=str(sum(1 for i in items if i["status"] == "ENFORCED")), sub="Actively evaluated", tone="emerald"),
            KpiCard(label="Data Policies", value=str(sum(1 for i in items if i["policy_type"].endswith("_DATA") or i["policy_type"] == "RECORD_OWNERSHIP")), sub="Org/Branch/Dept/Owner", tone="sky"),
        ],
    )


def save_access_policy(
    db: Session, actor: User, payload: AccessPolicyIn, policy_no: int | None, ip: str | None
) -> dict[str, Any]:
    cno = actor.company_no
    before = None
    if policy_no is None:
        row = SecAccessPolicy()
        stamp(row, actor, created=True)
        db.add(row)
    else:
        row = get_or_404(db, SecAccessPolicy, policy_no, cno, "Access policy")
        before = {"policy_name": row.policy_name, "config_json": row.config_json, "is_enforced": row.is_enforced}
        stamp(row, actor, created=False)
    row.policy_code = payload.policy_code
    row.policy_name = payload.policy_name.strip()
    row.policy_type = payload.policy_type
    row.description = payload.description
    row.config_json = payload.config_json
    row.is_enforced = flag(payload.is_enforced)
    row.priority = payload.priority
    row.is_active = flag(payload.is_active)
    flush_or_conflict(db, f"Policy '{payload.policy_code}'")

    invalidate_access_cache(cno)
    record_audit(
        db,
        actor=actor,
        company_no=cno,
        action="ACCESS_POLICY_SAVED",
        resource="uac.org-branch-scope",
        record_id=row.policy_no,
        ip_address=ip,
        before=before,
        after=payload.model_dump(),
    )
    db.commit()
    return {"id": row.policy_no}


def get_policy_by_type(db: Session, actor: User, policy_type: str) -> dict[str, Any]:
    row = (
        db.query(SecAccessPolicy)
        .filter(SecAccessPolicy.company_no == actor.company_no, SecAccessPolicy.policy_type == policy_type)
        .order_by(SecAccessPolicy.priority.asc())
        .first()
    )
    if not row:
        raise HTTPException(status_code=404, detail=f"Policy '{policy_type}' not provisioned.")
    return {
        "policy_no": row.policy_no,
        "policy_code": row.policy_code,
        "policy_name": row.policy_name,
        "policy_type": row.policy_type,
        "description": row.description,
        "config_json": dict(row.config_json or {}),
        "is_enforced": bool(row.is_enforced),
        "updated_at": iso(row.update_at or row.created_at),
    }


def update_policy_by_type(
    db: Session, actor: User, policy_type: str, payload: PolicyConfigUpdateIn, ip: str | None
) -> dict[str, Any]:
    cno = actor.company_no
    row = (
        db.query(SecAccessPolicy)
        .filter(SecAccessPolicy.company_no == cno, SecAccessPolicy.policy_type == policy_type)
        .order_by(SecAccessPolicy.priority.asc())
        .first()
    )
    if not row:
        raise HTTPException(status_code=404, detail=f"Policy '{policy_type}' not found.")
    before = {"config_json": row.config_json, "is_enforced": row.is_enforced}
    row.config_json = {**(row.config_json or {}), **payload.config_json}
    row.is_enforced = flag(payload.is_enforced)
    stamp(row, actor, created=False)
    invalidate_access_cache(cno)
    record_audit(
        db,
        actor=actor,
        company_no=cno,
        action=f"{policy_type}_UPDATED",
        resource=f"uac.{policy_type.lower().replace('_', '-')}",
        record_id=row.policy_no,
        ip_address=ip,
        before=before,
        after={"config_json": row.config_json, "is_enforced": payload.is_enforced},
    )
    db.commit()
    return get_policy_by_type(db, actor, policy_type)


# ============================================== 5b. MFA Configuration (TOTP) =


def _ensure_mfa_row(db: Session, user: User) -> SecMfaConfig:
    row = db.query(SecMfaConfig).filter(SecMfaConfig.user_no == user.user_no).first()
    if row is None:
        row = SecMfaConfig(
            user_no=user.user_no,
            email_otp_enabled=1,
            totp_enabled=0,
            preferred_method="EMAIL_OTP",
            created_by=user.user_no,
            company_no=user.company_no,
        )
        db.add(row)
        db.flush()
    return row


def get_my_mfa_config(db: Session, actor: User) -> dict[str, Any]:
    row = _ensure_mfa_row(db, actor)
    db.commit()
    return {
        "user_no": actor.user_no,
        "email_otp_enabled": bool(row.email_otp_enabled),
        "totp_enabled": bool(row.totp_enabled),
        "totp_verified_at": iso(row.totp_verified_at),
        "recovery_codes_remaining": len(row.recovery_codes_hash or []),
        "preferred_method": row.preferred_method if row.preferred_method in ("EMAIL_OTP", "TOTP") else "EMAIL_OTP",
        "last_verified_at": iso(row.last_verified_at),
    }


def start_totp_enrollment(db: Session, actor: User, ip: str | None) -> dict[str, Any]:
    row = _ensure_mfa_row(db, actor)
    secret = generate_totp_secret()
    row.totp_secret = secret
    row.totp_enabled = 0
    stamp(row, actor, created=False)
    record_audit(
        db, actor=actor, company_no=actor.company_no, action="MFA_TOTP_ENROLL_STARTED",
        resource="uac.mfa-configuration", record_id=actor.user_no, ip_address=ip,
    )
    db.commit()
    return {
        "secret": secret,
        "otpauth_uri": build_totp_uri(secret, actor.email, issuer="NovaERP"),
        "issuer": "NovaERP",
        "account": actor.email,
    }


def verify_totp_enrollment(db: Session, actor: User, payload: MfaTotpVerifyIn, ip: str | None) -> dict[str, Any]:
    row = _ensure_mfa_row(db, actor)
    if not row.totp_secret:
        raise HTTPException(status_code=400, detail="Start TOTP setup before verifying a code.")
    if not verify_totp_code(row.totp_secret, payload.code):
        raise HTTPException(status_code=400, detail="Invalid 6-digit authenticator code. Check device clock and retry.")
    recovery_codes = generate_recovery_codes(8)
    row.totp_enabled = 1
    row.totp_verified_at = utcnow()
    row.preferred_method = "TOTP"
    row.recovery_codes_hash = [hash_recovery_code(c) for c in recovery_codes]
    stamp(row, actor, created=False)
    record_audit(
        db, actor=actor, company_no=actor.company_no, action="MFA_TOTP_ENABLED",
        resource="uac.mfa-configuration", record_id=actor.user_no, ip_address=ip,
    )
    db.commit()
    return {"totp_enabled": True, "recovery_codes": recovery_codes}


def disable_totp(db: Session, actor: User, ip: str | None) -> dict[str, Any]:
    row = _ensure_mfa_row(db, actor)
    row.totp_enabled = 0
    row.totp_secret = None
    row.totp_verified_at = None
    if row.preferred_method == "TOTP":
        row.preferred_method = "EMAIL_OTP"
    stamp(row, actor, created=False)
    record_audit(
        db, actor=actor, company_no=actor.company_no, action="MFA_TOTP_DISABLED",
        resource="uac.mfa-configuration", record_id=actor.user_no, ip_address=ip,
    )
    db.commit()
    return {"totp_enabled": False}


def update_mfa_preferences(db: Session, actor: User, payload: MfaPreferencesIn, ip: str | None) -> dict[str, Any]:
    row = _ensure_mfa_row(db, actor)
    if payload.preferred_method == "TOTP" and not row.totp_enabled:
        raise HTTPException(status_code=400, detail="Enroll and verify TOTP before making it the preferred method.")
    row.email_otp_enabled = flag(payload.email_otp_enabled)
    row.preferred_method = payload.preferred_method
    stamp(row, actor, created=False)
    record_audit(
        db, actor=actor, company_no=actor.company_no, action="MFA_PREFERENCES_UPDATED",
        resource="uac.security-policy", record_id=actor.user_no, ip_address=ip,
        after=payload.model_dump(),
    )
    db.commit()
    return get_my_mfa_config(db, actor)


def list_mfa_adoption(db: Session, actor: User) -> ListResponse:
    cno = actor.company_no
    users = db.query(User).filter(User.company_no == cno, User.role != "bot").order_by(User.full_name).all()
    cfgs = {c.user_no: c for c in db.query(SecMfaConfig).filter(SecMfaConfig.company_no == cno).all()}
    items = []
    for u in users:
        c = cfgs.get(u.user_no)
        totp = bool(c and c.totp_enabled)
        email_otp = bool(c.email_otp_enabled) if c else True
        items.append(
            {
                "id": u.user_no,
                "full_name": u.full_name,
                "email": u.email,
                "email_otp_enabled": email_otp,
                "totp_enabled": totp,
                "preferred_method": (c.preferred_method if c and c.preferred_method in ("EMAIL_OTP", "TOTP") else "EMAIL_OTP"),
                "mfa_status": "TOTP_ACTIVE" if totp else ("EMAIL_OTP" if email_otp else "NO_MFA"),
                "last_verified_at": iso(c.last_verified_at) if c else None,
            }
        )
    totp_count = sum(1 for i in items if i["mfa_status"] == "TOTP_ACTIVE")
    no_mfa = sum(1 for i in items if i["mfa_status"] == "NO_MFA")
    return ListResponse(
        items=items,
        kpis=[
            KpiCard(label="TOTP Authenticator", value=str(totp_count), sub="RFC 6238 app enrolled", tone="emerald"),
            KpiCard(label="Email OTP Active", value=str(len(items) - totp_count - no_mfa), sub="New-device OTP guard", tone="sky"),
            KpiCard(label="Users Without MFA", value=str(no_mfa), sub="Enrollment recommended", tone="rose" if no_mfa else "emerald"),
        ],
    )


# ========================================= 8. Security Monitoring & Alerts ===


def list_security_events(
    db: Session,
    actor: User,
    *,
    severity: str | None = None,
    status_filter: str | None = None,
    alerts_only: bool = False,
) -> ListResponse:
    cno = actor.company_no
    q = db.query(SecSecurityEvent).filter(SecSecurityEvent.company_no == cno)
    if severity and severity != "ALL":
        q = q.filter(SecSecurityEvent.severity == severity.upper())
    if status_filter and status_filter != "ALL":
        q = q.filter(SecSecurityEvent.status == status_filter.upper())
    if alerts_only:
        q = q.filter(SecSecurityEvent.severity.in_(["HIGH", "CRITICAL"]))
    rows = q.order_by(SecSecurityEvent.event_no.desc()).limit(250).all()
    users = company_users(db, cno)
    items = []
    for e in rows:
        resolver = users.get(e.resolved_by) if e.resolved_by else None
        items.append(
            {
                "id": e.event_no,
                "event_code": e.event_code,
                "event_type": e.event_type,
                "severity": e.severity,
                "user_no": e.user_no,
                "username": e.username or "—",
                "module_code": e.module_code or "UAC",
                "ip_address": e.ip_address or "127.0.0.1",
                "device_info": e.device_info or "—",
                "summary": e.summary,
                "details_json": e.details_json,
                "status": e.status,
                "resolved_by_name": resolver.full_name if resolver else None,
                "resolved_at": iso(e.resolved_at),
                "resolution_note": e.resolution_note,
                "timestamp": iso(e.created_at),
            }
        )
    return ListResponse(
        items=items,
        kpis=[
            KpiCard(label="Open Alerts", value=str(sum(1 for i in items if i["status"] == "OPEN")), sub="Unresolved security events", tone="rose"),
            KpiCard(label="Critical / High", value=str(sum(1 for i in items if i["severity"] in ("CRITICAL", "HIGH"))), sub="Priority triage queue", tone="amber"),
            KpiCard(label="Resolved", value=str(sum(1 for i in items if i["status"] == "RESOLVED")), sub="Investigated & closed", tone="emerald"),
        ],
    )


def resolve_security_event(
    db: Session, actor: User, event_no: int, payload: SecurityEventResolveIn, ip: str | None
) -> dict[str, Any]:
    row = get_or_404(db, SecSecurityEvent, event_no, actor.company_no, "Security event")
    before = {"status": row.status}
    row.status = payload.status
    row.resolved_by = actor.user_no
    row.resolved_at = utcnow()
    row.resolution_note = payload.resolution_note
    stamp(row, actor, created=False)
    record_audit(
        db,
        actor=actor,
        company_no=actor.company_no,
        action=f"SECURITY_EVENT_{payload.status}",
        resource="uac.security-alerts",
        record_id=row.event_code,
        ip_address=ip,
        before=before,
        after=payload.model_dump(),
    )
    db.commit()
    return {"id": event_no, "status": row.status}


def list_data_change_log(db: Session, actor: User, search: str | None = None) -> ListResponse:
    cno = actor.company_no
    rows = (
        db.query(SecAuditLog)
        .filter(
            SecAuditLog.company_no == cno,
            or_(SecAuditLog.before_data.isnot(None), SecAuditLog.after_data.isnot(None)),
        )
        .order_by(SecAuditLog.audit_no.desc())
        .limit(250)
        .all()
    )
    term = (search or "").strip().lower()
    items = []
    for r in rows:
        item = {
            "id": r.audit_no,
            "event_id": r.event_id,
            "timestamp": iso(r.created_at),
            "actor_email": r.actor_email or "system",
            "module_code": r.module_code or "UAC",
            "branch_code": r.branch_code or "HQ",
            "action": r.action,
            "resource": r.resource,
            "record_id": r.record_id or "—",
            "outcome": r.outcome,
            "ip_address": r.ip_address or "127.0.0.1",
            "before_data": r.before_data,
            "after_data": r.after_data,
        }
        if term and term not in f"{item['actor_email']} {item['action']} {item['resource']} {item['record_id']}".lower():
            continue
        items.append(item)
    return ListResponse(
        items=items,
        kpis=[
            KpiCard(label="Data Changes", value=str(len(items)), sub="Before/after value diffs", tone="indigo"),
            KpiCard(label="Permission / Role Edits", value=str(sum(1 for i in items if "ROLE" in i["action"] or "PERMISSION" in i["action"])), sub="RBAC configuration changes", tone="amber"),
            KpiCard(label="User Lifecycle Edits", value=str(sum(1 for i in items if "USER_" in i["action"] or "PASSWORD" in i["action"])), sub="Account modifications", tone="sky"),
        ],
    )


# ========================================== 9. Security Dashboard & Reports ==


def get_security_dashboard(db: Session, actor: User) -> dict[str, Any]:
    """Live executive Security Dashboard covering all 11 metrics in Section 3.M."""
    cno = actor.company_no
    now = utcnow()
    last_24h = now - timedelta(hours=24)

    all_users = db.query(User).filter(User.company_no == cno, User.role != "bot").all()
    sec_users = {s.user_no: s for s in db.query(SecUser).filter(SecUser.company_no == cno).all()}
    mfa_rows = {m.user_no: m for m in db.query(SecMfaConfig).filter(SecMfaConfig.company_no == cno).all()}

    total_users = len(all_users)
    active_users = sum(
        1
        for u in all_users
        if u.is_active == 1 and (sec_users.get(u.user_no) is None or sec_users[u.user_no].account_status == "ACTIVE")
    )
    inactive_users = total_users - active_users
    locked_accounts = sum(1 for s in sec_users.values() if s.account_status == "LOCKED")
    users_without_mfa = sum(
        1
        for u in all_users
        if not (mfa_rows.get(u.user_no) and mfa_rows[u.user_no].totp_enabled)
    )
    open_sod_violations = (
        db.query(SecSodViolation)
        .filter(SecSodViolation.company_no == cno, SecSodViolation.status == "OPEN")
        .count()
    )

    active_sessions = (
        db.query(SecUserSession)
        .filter(SecUserSession.company_no == cno, SecUserSession.revoked_at.is_(None))
        .count()
    )
    failed_logins_24h = (
        db.query(SecLoginHistory)
        .filter(
            SecLoginHistory.company_no == cno,
            SecLoginHistory.success == 0,
            SecLoginHistory.created_at >= last_24h,
        )
        .count()
    )
    total_roles = (
        db.query(SecRole)
        .filter(SecRole.company_no == cno, SecRole.is_active == 1, SecRole.deleted_at.is_(None))
        .count()
    )
    pending_requests = (
        db.query(SecAccessRequest)
        .filter(SecAccessRequest.company_no == cno, SecAccessRequest.status == "PENDING")
        .count()
    )
    open_alerts = (
        db.query(SecSecurityEvent)
        .filter(SecSecurityEvent.company_no == cno, SecSecurityEvent.status == "OPEN")
        .count()
    )

    recent_perm_changes = (
        db.query(SecAuditLog)
        .filter(
            SecAuditLog.company_no == cno,
            or_(
                SecAuditLog.action.ilike("%ROLE%"),
                SecAuditLog.action.ilike("%PERMISSION%"),
                SecAuditLog.action.ilike("%MENU%"),
                SecAuditLog.action.ilike("%POLICY%"),
            ),
        )
        .order_by(SecAuditLog.audit_no.desc())
        .limit(10)
        .all()
    )
    recent_activities = (
        db.query(SecAuditLog)
        .filter(SecAuditLog.company_no == cno)
        .order_by(SecAuditLog.audit_no.desc())
        .limit(12)
        .all()
    )
    recent_alerts = (
        db.query(SecSecurityEvent)
        .filter(SecSecurityEvent.company_no == cno)
        .order_by(SecSecurityEvent.event_no.desc())
        .limit(10)
        .all()
    )
    chain = verify_chain(db, cno)
    mfa_adoption_pct = round(((total_users - users_without_mfa) / total_users) * 100) if total_users else 100
    score = 100
    if not chain["verified"]:
        score -= 30
    if open_alerts > 0:
        score -= min(20, open_alerts * 4)
    if open_sod_violations > 0:
        score -= min(20, open_sod_violations * 5)
    if users_without_mfa > 0 and total_users > 0:
        score -= min(15, round((users_without_mfa / total_users) * 15))
    if failed_logins_24h >= 10:
        score -= 10
    security_score = max(0, min(100, score))

    return {
        "metrics": {
            "total_users": total_users,
            "active_users": active_users,
            "inactive_users": inactive_users,
            "locked_accounts": locked_accounts,
            "active_sessions": active_sessions,
            "failed_logins_24h": failed_logins_24h,
            "users_without_totp_mfa": users_without_mfa,
            "mfa_adoption_pct": mfa_adoption_pct,
            "total_roles": total_roles,
            "pending_access_requests": pending_requests,
            "open_security_alerts": open_alerts,
            "open_sod_violations": open_sod_violations,
            "audit_chain_intact": chain["verified"],
            "audit_records": chain["checked_records"],
            "security_score": security_score,
        },
        "recent_permission_changes": [
            {
                "id": a.audit_no,
                "timestamp": iso(a.created_at),
                "actor_email": a.actor_email,
                "action": a.action,
                "resource": a.resource,
                "record_id": a.record_id,
            }
            for a in recent_perm_changes
        ],
        "recent_security_activities": [
            {
                "id": a.audit_no,
                "timestamp": iso(a.created_at),
                "actor_email": a.actor_email,
                "action": a.action,
                "resource": a.resource,
                "outcome": a.outcome,
                "ip_address": a.ip_address,
            }
            for a in recent_activities
        ],
        "security_alerts": [
            {
                "id": e.event_no,
                "event_code": e.event_code,
                "event_type": e.event_type,
                "severity": e.severity,
                "summary": e.summary,
                "status": e.status,
                "timestamp": iso(e.created_at),
            }
            for e in recent_alerts
        ],
    }


def report_login_history(db: Session, actor: User, search: str | None = None) -> ListResponse:
    cno = actor.company_no
    rows = (
        db.query(SecLoginHistory)
        .filter(SecLoginHistory.company_no == cno)
        .order_by(SecLoginHistory.history_no.desc())
        .limit(300)
        .all()
    )
    term = (search or "").strip().lower()
    items = []
    for r in rows:
        item = {
            "id": r.history_no,
            "timestamp": iso(r.created_at),
            "username": r.username,
            "email": r.email,
            "event_type": r.event_type,
            "status": "SUCCESS" if r.success else "FAILED",
            "mfa_method": r.mfa_method or "NONE",
            "device_name": r.device_name or "—",
            "browser": r.browser or "—",
            "os": r.os or "—",
            "ip_address": r.ip_address or "127.0.0.1",
            "branch_code": r.branch_code or "HQ",
            "failure_reason": r.failure_reason or "—",
        }
        if term and term not in f"{item['username']} {item['email']} {item['event_type']} {item['ip_address']}".lower():
            continue
        items.append(item)
    return ListResponse(
        items=items,
        kpis=[
            KpiCard(label="Total Events", value=str(len(items)), sub="Login, MFA & logout history", tone="indigo"),
            KpiCard(label="Successful", value=str(sum(1 for i in items if i["status"] == "SUCCESS")), sub="Authenticated events", tone="emerald"),
            KpiCard(label="Failed / Blocked", value=str(sum(1 for i in items if i["status"] == "FAILED")), sub="Rejected attempts", tone="rose"),
        ],
    )


def report_inactive_expired_accounts(db: Session, actor: User) -> ListResponse:
    cno = actor.company_no
    now = utcnow()
    users = db.query(User).filter(User.company_no == cno, User.role != "bot").all()
    secs = {s.user_no: s for s in db.query(SecUser).filter(SecUser.company_no == cno).all()}
    items = []
    for u in users:
        s = secs.get(u.user_no)
        st = s.account_status if s else ("ACTIVE" if u.is_active == 1 else "INACTIVE")
        expired = bool(s and s.account_expires_at and s.account_expires_at <= now)
        if u.is_active != 1 or st != "ACTIVE" or expired:
            items.append(
                {
                    "id": u.user_no,
                    "username": s.username if s else u.email.split("@")[0],
                    "full_name": u.full_name,
                    "email": u.email,
                    "account_status": "EXPIRED" if expired else st,
                    "account_expires_at": iso(s.account_expires_at) if s else None,
                    "last_login_at": iso(u.last_login_at),
                    "reason": (s.status_reason if s else None) or "Account inactive or expired",
                }
            )
    return ListResponse(
        items=items,
        kpis=[
            KpiCard(label="Flagged Accounts", value=str(len(items)), sub="Inactive, locked or expired", tone="amber"),
            KpiCard(label="Locked", value=str(sum(1 for i in items if i["account_status"] == "LOCKED")), sub="Awaiting unlock", tone="rose"),
            KpiCard(label="Expired", value=str(sum(1 for i in items if i["account_status"] == "EXPIRED")), sub="Past expiration date", tone="sky"),
        ],
    )


def report_role_permission_mapping(db: Session, actor: User) -> ListResponse:
    cno = actor.company_no
    roles = {r.role_no: r for r in db.query(SecRole).filter(SecRole.company_no == cno).all()}
    perms = {p.perm_no: p for p in db.query(SecPermission).filter(SecPermission.company_no == cno).all()}
    grants = db.query(SecRolePermission).filter(SecRolePermission.company_no == cno).all()
    items = []
    for g in grants:
        r = roles.get(g.role_no)
        p = perms.get(g.perm_no)
        if not r or not p:
            continue
        items.append(
            {
                "id": g.role_perm_no,
                "role_code": r.role_code,
                "role_name": r.role_name,
                "module_code": p.module_code,
                "perm_code": p.perm_code,
                "resource_name": p.resource_name,
                "actions": ", ".join(g.actions or []),
                "effect": g.effect,
            }
        )
    return ListResponse(
        items=items,
        kpis=[
            KpiCard(label="Role-Permission Grants", value=str(len(items)), sub="Active RBAC mappings", tone="indigo"),
            KpiCard(label="Roles Covered", value=str(len({i["role_code"] for i in items})), sub="With explicit grants", tone="emerald"),
            KpiCard(label="Explicit DENY Rules", value=str(sum(1 for i in items if i["effect"] == "DENY")), sub="Hard deny overrides", tone="rose"),
        ],
    )
