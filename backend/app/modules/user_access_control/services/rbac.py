"""RBAC configuration services (Forms › Setup)."""

from __future__ import annotations

from typing import Any

from fastapi import HTTPException, status
from sqlalchemy import func
from sqlalchemy.orm import Session

from app.models.auth import User
from app.models.user_access_control import (
    SecMenuConfig,
    SecPermission,
    SecRole,
    SecRolePermission,
    SecSodRule,
    SecUserRole,
)
from app.modules.user_access_control.constants import CATEGORY_ACTIONS, SUPER_ADMIN_ROLE
from app.modules.user_access_control.schemas import (
    KpiCard,
    ListResponse,
    MenuBulkVisibilityIn,
    MenuConfigIn,
    MenuReorderIn,
    PermissionIn,
    PermissionPatch,
    RoleIn,
    RoleMatrixIn,
    SodRuleIn,
)
from app.modules.user_access_control.services.audit import record_audit
from app.modules.user_access_control.services.authorization import invalidate_access_cache
from app.modules.user_access_control.services.catalog import (
    MODULE_LABELS,
    iter_menu_entries,
    sync_permission_catalog,
)
from app.modules.user_access_control.services.common import (
    flag,
    flush_or_conflict,
    get_or_404,
    iso,
    stamp,
)

# =============================================================== Roles ======


def _role_to_dict(role: SecRole, names: dict[int, str], members: dict[int, int], grants: dict[int, int]) -> dict:
    return {
        "id": role.role_no,
        "role_code": role.role_code,
        "role_name": role.role_name,
        "description": role.description,
        "parent_role_no": role.parent_role_no,
        "parent_role_name": names.get(role.parent_role_no) if role.parent_role_no else None,
        "is_system": bool(role.is_system),
        "member_count": members.get(role.role_no, 0),
        "grant_count": grants.get(role.role_no, 0),
        "is_active": bool(role.is_active),
        "status": "ACTIVE" if role.is_active else "INACTIVE",
        "updated_at": iso(role.update_at or role.created_at),
    }


def list_roles(db: Session, actor: User) -> ListResponse:
    cno = actor.company_no
    roles = db.query(SecRole).filter(SecRole.company_no == cno).order_by(SecRole.is_system.desc(), SecRole.role_name).all()
    names = {r.role_no: r.role_name for r in roles}
    members = dict(
        db.query(SecUserRole.role_no, func.count(SecUserRole.user_role_no))
        .filter(SecUserRole.company_no == cno, SecUserRole.is_active == 1)
        .group_by(SecUserRole.role_no)
        .all()
    )
    grants = dict(
        db.query(SecRolePermission.role_no, func.count(SecRolePermission.role_perm_no))
        .filter(SecRolePermission.company_no == cno)
        .group_by(SecRolePermission.role_no)
        .all()
    )
    items = [_role_to_dict(r, names, members, grants) for r in roles]
    return ListResponse(
        items=items,
        kpis=[
            KpiCard(label="Roles", value=str(len(items)), sub="System & custom", tone="indigo"),
            KpiCard(label="Active", value=str(sum(i["is_active"] for i in items)), sub="Assignable now", tone="emerald"),
            KpiCard(label="Unassigned", value=str(sum(1 for i in items if i["member_count"] == 0)), sub="Candidates for cleanup", tone="amber"),
        ],
    )


def _assert_no_cycle(db: Session, role_no: int | None, parent_no: int | None) -> None:
    seen: set[int] = set()
    current = parent_no
    while current:
        if current == role_no or current in seen:
            raise HTTPException(status_code=400, detail="Parent role would create a circular hierarchy.")
        seen.add(current)
        parent = db.get(SecRole, current)
        current = parent.parent_role_no if parent else None


def save_role(db: Session, actor: User, payload: RoleIn, role_no: int | None, ip: str | None) -> dict:
    cno = actor.company_no
    if payload.parent_role_no:
        get_or_404(db, SecRole, payload.parent_role_no, cno, "Parent role")
    before = None
    if role_no is None:
        role = SecRole()
        stamp(role, actor, created=True)
        db.add(role)
    else:
        role = get_or_404(db, SecRole, role_no, cno, "Role")
        before = {"role_code": role.role_code, "role_name": role.role_name, "is_active": role.is_active}
        if role.is_system and payload.role_code != role.role_code:
            raise HTTPException(status_code=400, detail="System role codes cannot be changed.")
        if role.is_system and not payload.is_active:
            raise HTTPException(status_code=400, detail="System roles cannot be deactivated.")
        _assert_no_cycle(db, role_no, payload.parent_role_no)
        stamp(role, actor, created=False)
    role.role_code = payload.role_code
    role.role_name = payload.role_name
    role.description = payload.description
    role.parent_role_no = payload.parent_role_no
    role.role_level = payload.role_level
    role.is_active = flag(payload.is_active)
    flush_or_conflict(db, f"Role '{payload.role_code}'")
    invalidate_access_cache(cno)
    record_audit(db, actor=actor, company_no=cno, action="ROLE_UPDATED" if before else "ROLE_CREATED",
                 resource="uac.role-setup", record_id=role.role_no, ip_address=ip, before=before,
                 after=payload.model_dump())
    db.commit()
    return {"id": role.role_no}


def delete_role(db: Session, actor: User, role_no: int, ip: str | None) -> None:
    role = get_or_404(db, SecRole, role_no, actor.company_no, "Role")
    if role.is_system:
        raise HTTPException(status_code=400, detail="System roles cannot be deleted.")
    in_use = db.query(SecUserRole).filter(SecUserRole.role_no == role_no, SecUserRole.is_active == 1).count()
    if in_use:
        raise HTTPException(status_code=409, detail=f"Role is assigned to {in_use} user(s). Reassign them first.")
    snapshot = {"role_code": role.role_code, "role_name": role.role_name}
    db.delete(role)
    invalidate_access_cache(actor.company_no)
    record_audit(db, actor=actor, company_no=actor.company_no, action="ROLE_DELETED", resource="uac.role-setup",
                 record_id=role_no, ip_address=ip, before=snapshot)
    db.commit()


# ========================================================= Permissions ======


def list_permissions(db: Session, actor: User) -> ListResponse:
    cno = actor.company_no
    perms = (
        db.query(SecPermission)
        .filter(SecPermission.company_no == cno, SecPermission.is_active == 1)
        .order_by(SecPermission.module_code, SecPermission.category, SecPermission.resource_name)
        .all()
    )
    granted = dict(
        db.query(SecRolePermission.perm_no, func.count(SecRolePermission.role_perm_no))
        .filter(SecRolePermission.company_no == cno, SecRolePermission.effect == "ALLOW")
        .group_by(SecRolePermission.perm_no)
        .all()
    )
    items = [
        {
            "id": p.perm_no,
            "perm_code": p.perm_code,
            "module_code": p.module_code,
            "module_label": MODULE_LABELS.get(p.module_code, p.module_code),
            "category": p.category,
            "resource_name": p.resource_name,
            "supported_actions": list(p.supported_actions or []),
            "actions_label": " · ".join(p.supported_actions or []),
            "is_sensitive": bool(p.is_sensitive),
            "sensitivity": "STEP-UP" if p.is_sensitive else "STANDARD",
            "is_active": bool(p.is_active),
            "status": "ACTIVE" if p.is_active else "INACTIVE",
            "granted_roles": granted.get(p.perm_no, 0),
        }
        for p in perms
    ]
    return ListResponse(
        items=items,
        kpis=[
            KpiCard(label="Resources", value=str(len(items)), sub="Dynamic & auto-synced", tone="indigo"),
            KpiCard(label="Sensitive", value=str(sum(i["is_sensitive"] for i in items)), sub="Step-up advised", tone="amber"),
            KpiCard(label="Ungranted", value=str(sum(1 for i in items if not i["granted_roles"])), sub="No role grants yet", tone="sky"),
        ],
    )


def save_permission(db: Session, actor: User, payload: PermissionIn, perm_no: int | None, ip: str | None) -> dict:
    cno = actor.company_no
    before = None
    if perm_no is None:
        perm = SecPermission()
        stamp(perm, actor, created=True)
        db.add(perm)
    else:
        perm = get_or_404(db, SecPermission, perm_no, cno, "Permission")
        before = {"perm_code": perm.perm_code, "resource_name": perm.resource_name, "supported_actions": perm.supported_actions}
        stamp(perm, actor, created=False)
    perm.perm_code = payload.perm_code.strip().lower()
    perm.module_code = payload.module_code
    perm.category = payload.category
    perm.resource_name = payload.resource_name.strip()
    perm.supported_actions = sorted(set(payload.supported_actions))
    perm.is_sensitive = flag(payload.is_sensitive)
    perm.is_active = flag(payload.is_active)
    flush_or_conflict(db, f"Permission '{perm.perm_code}'")
    record_audit(
        db, actor=actor, company_no=cno,
        action="PERMISSION_UPDATED" if before else "PERMISSION_CREATED",
        resource="uac.permission-catalog", record_id=perm.perm_no, ip_address=ip,
        before=before, after=payload.model_dump(),
    )
    db.commit()
    return {"id": perm.perm_no}


def delete_permission(db: Session, actor: User, perm_no: int, ip: str | None) -> None:
    perm = get_or_404(db, SecPermission, perm_no, actor.company_no, "Permission")
    snapshot = {"perm_code": perm.perm_code, "resource_name": perm.resource_name}
    db.delete(perm)
    record_audit(
        db, actor=actor, company_no=actor.company_no, action="PERMISSION_DELETED",
        resource="uac.permission-catalog", record_id=perm_no, ip_address=ip, before=snapshot,
    )
    db.commit()


def sync_catalog_now(db: Session, actor: User, ip: str | None) -> dict:
    inserted = sync_permission_catalog(db, actor.company_no, actor.user_no)
    record_audit(
        db, actor=actor, company_no=actor.company_no, action="CATALOG_SYNCED",
        resource="uac.permission-catalog", ip_address=ip, after={"inserted": inserted},
    )
    db.commit()
    return {"inserted": inserted}


def patch_permission(db: Session, actor: User, perm_no: int, payload: PermissionPatch, ip: str | None) -> dict:
    perm = get_or_404(db, SecPermission, perm_no, actor.company_no, "Permission")
    before = {"resource_name": perm.resource_name, "is_sensitive": perm.is_sensitive, "is_active": perm.is_active}
    if payload.resource_name is not None:
        perm.resource_name = payload.resource_name
    if payload.is_sensitive is not None:
        perm.is_sensitive = flag(payload.is_sensitive)
    if payload.is_active is not None:
        perm.is_active = flag(payload.is_active)
    stamp(perm, actor, created=False)
    record_audit(db, actor=actor, company_no=actor.company_no, action="PERMISSION_UPDATED",
                 resource="uac.permission-catalog", record_id=perm_no, ip_address=ip, before=before,
                 after=payload.model_dump(exclude_none=True))
    db.commit()
    return {"id": perm_no}


# =============================================== Dynamic Modules & Menus ====


def list_menus(db: Session, actor: User) -> ListResponse:
    cno = actor.company_no
    sync_permission_catalog(db, cno, actor.user_no)
    db.commit()
    rows = (
        db.query(SecMenuConfig)
        .filter(SecMenuConfig.company_no == cno)
        .order_by(SecMenuConfig.sort_order.asc(), SecMenuConfig.menu_no.asc())
        .all()
    )
    builtin_routes = {entry["route_path"] for entry in iter_menu_entries()}
    perm_by_code = {
        p.perm_code: p.perm_no
        for p in db.query(SecPermission).filter(SecPermission.company_no == cno).all()
    }
    granted_by_perm_no = dict(
        db.query(SecRolePermission.perm_no, func.count(SecRolePermission.role_perm_no))
        .filter(SecRolePermission.company_no == cno, SecRolePermission.effect == "ALLOW")
        .group_by(SecRolePermission.perm_no)
        .all()
    )
    items = []
    for m in rows:
        pno = perm_by_code.get(m.perm_code)
        items.append(
            {
                "id": m.menu_no,
                "module_code": m.module_code,
                "module_label": MODULE_LABELS.get(m.module_code, m.module_code),
                "category": m.category,
                "slug": m.slug,
                "display_label": m.display_label,
                "route_path": m.route_path,
                "perm_code": m.perm_code,
                "sort_order": m.sort_order,
                "is_visible": bool(m.is_visible),
                "is_active": bool(m.is_active),
                "is_builtin": m.route_path in builtin_routes,
                "granted_roles": granted_by_perm_no.get(pno, 0) if pno else 0,
                "status": "VISIBLE" if (m.is_visible and m.is_active) else "HIDDEN",
            }
        )
    custom_count = sum(1 for i in items if not i["is_builtin"])
    return ListResponse(
        items=items,
        kpis=[
            KpiCard(label="Configured Menus", value=str(len(items)), sub=f"{custom_count} custom · {len(items) - custom_count} built-in", tone="indigo"),
            KpiCard(label="Visible", value=str(sum(1 for i in items if i["status"] == "VISIBLE")), sub="Shown to permitted roles", tone="emerald"),
            KpiCard(label="Hidden / Disabled", value=str(sum(1 for i in items if i["status"] != "VISIBLE")), sub="Hidden tenant-wide", tone="amber"),
        ],
    )


def save_menu(db: Session, actor: User, payload: MenuConfigIn, menu_no: int | None, ip: str | None) -> dict:
    cno = actor.company_no
    before = None
    if menu_no is None:
        menu = SecMenuConfig()
        stamp(menu, actor, created=True)
        db.add(menu)
    else:
        menu = get_or_404(db, SecMenuConfig, menu_no, cno, "Menu configuration")
        before = {
            "display_label": menu.display_label,
            "perm_code": menu.perm_code,
            "sort_order": menu.sort_order,
            "is_visible": menu.is_visible,
            "category": menu.category,
        }
        stamp(menu, actor, created=False)

    clean_perm = payload.perm_code.strip().lower()
    menu.module_code = payload.module_code
    menu.category = payload.category
    menu.slug = payload.slug.strip().lower()
    menu.display_label = payload.display_label.strip()
    menu.route_path = payload.route_path.strip()
    menu.perm_code = clean_perm
    menu.sort_order = payload.sort_order
    menu.is_visible = flag(payload.is_visible)
    menu.is_active = flag(payload.is_active)
    flush_or_conflict(db, f"Menu route '{menu.route_path}'")

    created_perm = False
    if payload.auto_create_permission:
        existing_perm = (
            db.query(SecPermission)
            .filter(SecPermission.company_no == cno, SecPermission.perm_code == clean_perm)
            .first()
        )
        if existing_perm is None:
            perm_cat = "transaction" if payload.category == "standalone" else payload.category
            db.add(
                SecPermission(
                    perm_code=clean_perm,
                    module_code=payload.module_code,
                    category=perm_cat,
                    resource_name=menu.display_label,
                    supported_actions=CATEGORY_ACTIONS.get(perm_cat, ["VIEW", "ADD", "EDIT", "DELETE"]),
                    is_sensitive=0,
                    is_active=1,
                    created_by=actor.user_no,
                    company_no=cno,
                )
            )
            created_perm = True

    record_audit(
        db, actor=actor, company_no=cno,
        action="MENU_UPDATED" if before else "MENU_CREATED",
        resource="uac.module-menu-setup", record_id=menu.menu_no, ip_address=ip,
        before=before, after={**payload.model_dump(), "auto_created_permission": created_perm},
    )
    db.commit()
    return {"id": menu.menu_no, "created_permission": created_perm}


def reorder_menus(db: Session, actor: User, payload: MenuReorderIn, ip: str | None) -> dict:
    cno = actor.company_no
    ids = [item.menu_no for item in payload.items]
    rows = {
        m.menu_no: m
        for m in db.query(SecMenuConfig)
        .filter(SecMenuConfig.company_no == cno, SecMenuConfig.menu_no.in_(ids))
        .all()
    }
    updated = 0
    for item in payload.items:
        menu = rows.get(item.menu_no)
        if menu is not None and menu.sort_order != item.sort_order:
            menu.sort_order = item.sort_order
            stamp(menu, actor, created=False)
            updated += 1
    record_audit(
        db, actor=actor, company_no=cno, action="MENUS_REORDERED",
        resource="uac.module-menu-setup", ip_address=ip,
        after={"updated": updated, "count": len(payload.items)},
    )
    db.commit()
    return {"updated": updated}


def bulk_menu_visibility(db: Session, actor: User, payload: MenuBulkVisibilityIn, ip: str | None) -> dict:
    cno = actor.company_no
    rows = (
        db.query(SecMenuConfig)
        .filter(SecMenuConfig.company_no == cno, SecMenuConfig.menu_no.in_(payload.menu_nos))
        .all()
    )
    vis = flag(payload.is_visible)
    updated = 0
    for menu in rows:
        # Never allow bulk-hiding the Menu Setup screen itself
        if vis == 0 and menu.route_path == "/user-access-control/forms/setup/module-menu-setup":
            continue
        menu.is_visible = vis
        stamp(menu, actor, created=False)
        updated += 1
    record_audit(
        db, actor=actor, company_no=cno, action="MENUS_BULK_VISIBILITY",
        resource="uac.module-menu-setup", ip_address=ip,
        after={"updated": updated, "is_visible": payload.is_visible},
    )
    db.commit()
    return {"updated": updated, "is_visible": payload.is_visible}


def reset_menus_to_defaults(db: Session, actor: User, ip: str | None) -> dict:
    cno = actor.company_no
    existing = {
        m.route_path: m
        for m in db.query(SecMenuConfig).filter(SecMenuConfig.company_no == cno).all()
    }
    restored = 0
    inserted = 0
    for entry in iter_menu_entries():
        row = existing.get(entry["route_path"])
        if row is None:
            db.add(SecMenuConfig(**entry, created_by=actor.user_no, company_no=cno))
            inserted += 1
        else:
            row.module_code = entry["module_code"]
            row.category = entry["category"]
            row.slug = entry["slug"]
            row.display_label = entry["display_label"]
            row.perm_code = entry["perm_code"]
            row.sort_order = entry["sort_order"]
            row.is_visible = 1
            row.is_active = 1
            stamp(row, actor, created=False)
            restored += 1
    record_audit(
        db, actor=actor, company_no=cno, action="MENUS_RESET_DEFAULTS",
        resource="uac.module-menu-setup", ip_address=ip,
        after={"restored": restored, "inserted": inserted},
    )
    db.commit()
    return {"restored": restored, "inserted": inserted}


def delete_menu(db: Session, actor: User, menu_no: int, ip: str | None) -> None:
    menu = get_or_404(db, SecMenuConfig, menu_no, actor.company_no, "Menu configuration")
    snapshot = {"route_path": menu.route_path, "display_label": menu.display_label}
    db.delete(menu)
    record_audit(
        db, actor=actor, company_no=actor.company_no, action="MENU_DELETED",
        resource="uac.module-menu-setup", record_id=menu_no, ip_address=ip, before=snapshot,
    )
    db.commit()


# ======================================================= Role matrix ========


def get_role_matrix(db: Session, actor: User, role_no: int) -> dict[str, Any]:
    cno = actor.company_no
    role = get_or_404(db, SecRole, role_no, cno, "Role")
    grants = {g.perm_no: g for g in db.query(SecRolePermission).filter(SecRolePermission.role_no == role_no).all()}
    perms = (
        db.query(SecPermission)
        .filter(SecPermission.company_no == cno, SecPermission.is_active == 1)
        .order_by(SecPermission.module_code, SecPermission.category, SecPermission.resource_name)
        .all()
    )
    modules: dict[str, dict[str, Any]] = {}
    for p in perms:
        g = grants.get(p.perm_no)
        bucket = modules.setdefault(
            p.module_code,
            {"module_code": p.module_code, "label": MODULE_LABELS.get(p.module_code, p.module_code), "permissions": []},
        )
        bucket["permissions"].append(
            {
                "perm_no": p.perm_no,
                "perm_code": p.perm_code,
                "resource_name": p.resource_name,
                "category": p.category,
                "supported_actions": list(p.supported_actions or []),
                "is_sensitive": bool(p.is_sensitive),
                "actions": list(g.actions or []) if g else [],
                "effect": g.effect if g else "ALLOW",
            }
        )
    return {
        "role": {
            "role_no": role.role_no,
            "role_code": role.role_code,
            "role_name": role.role_name,
            "is_system": bool(role.is_system),
            "is_superuser_role": role.role_code == SUPER_ADMIN_ROLE,
        },
        "modules": list(modules.values()),
    }


def save_role_matrix(db: Session, actor: User, role_no: int, payload: RoleMatrixIn, ip: str | None) -> dict:
    cno = actor.company_no
    role = get_or_404(db, SecRole, role_no, cno, "Role")
    if role.role_code == SUPER_ADMIN_ROLE:
        raise HTTPException(status_code=400, detail="Super Administrator bypasses RBAC; its matrix is not editable.")
    supported = {
        p.perm_no: set(p.supported_actions or [])
        for p in db.query(SecPermission).filter(SecPermission.company_no == cno).all()
    }
    existing = {g.perm_no: g for g in db.query(SecRolePermission).filter(SecRolePermission.role_no == role_no).all()}
    desired: dict[int, tuple[list[str], str]] = {}
    for grant in payload.grants:
        if grant.perm_no not in supported:
            raise HTTPException(status_code=400, detail=f"Unknown permission #{grant.perm_no}.")
        invalid = set(grant.actions) - supported[grant.perm_no]
        if invalid:
            raise HTTPException(status_code=400, detail=f"Unsupported action(s) {sorted(invalid)} for permission #{grant.perm_no}.")
        if grant.actions or grant.effect == "DENY":
            desired[grant.perm_no] = (sorted(set(grant.actions)), grant.effect)

    added = updated = removed = 0
    for perm_no, row in existing.items():
        if perm_no not in desired:
            db.delete(row)
            removed += 1
    for perm_no, (actions, effect) in desired.items():
        row = existing.get(perm_no)
        if row is None:
            db.add(SecRolePermission(role_no=role_no, perm_no=perm_no, actions=actions, effect=effect,
                                     created_by=actor.user_no, company_no=cno))
            added += 1
        elif sorted(row.actions or []) != actions or row.effect != effect:
            row.actions, row.effect = actions, effect
            stamp(row, actor, created=False)
            updated += 1
    db.flush()

    from app.modules.user_access_control.services.governance import rescan_role_holders

    flagged = rescan_role_holders(db, cno, role_no)
    invalidate_access_cache(cno)
    summary = {"added": added, "updated": updated, "removed": removed, "sod_flags": flagged}
    record_audit(db, actor=actor, company_no=cno, action="ROLE_MATRIX_SAVED", resource="uac.role-permission-matrix",
                 record_id=role_no, ip_address=ip, after={"role_code": role.role_code, **summary})
    db.commit()
    return summary


# =========================================================== SoD rules ======


def list_sod_rules(db: Session, actor: User) -> ListResponse:
    from app.models.user_access_control import SecSodViolation

    cno = actor.company_no
    perms = {p.perm_no: p for p in db.query(SecPermission).filter(SecPermission.company_no == cno).all()}
    open_counts = dict(
        db.query(SecSodViolation.sod_rule_no, func.count(SecSodViolation.violation_no))
        .filter(SecSodViolation.company_no == cno, SecSodViolation.status == "OPEN")
        .group_by(SecSodViolation.sod_rule_no)
        .all()
    )
    rules = db.query(SecSodRule).filter(SecSodRule.company_no == cno).order_by(SecSodRule.rule_code).all()

    def duty(perm_no: int, action: str) -> str:
        p = perms.get(perm_no)
        return f"{p.resource_name} · {action}" if p else f"#{perm_no} · {action}"

    items = [
        {
            "id": r.sod_rule_no,
            "rule_code": r.rule_code,
            "rule_name": r.rule_name,
            "perm_a_no": r.perm_a_no,
            "action_a": r.action_a,
            "perm_b_no": r.perm_b_no,
            "action_b": r.action_b,
            "duty_a": duty(r.perm_a_no, r.action_a),
            "duty_b": duty(r.perm_b_no, r.action_b),
            "severity": r.severity,
            "enforcement": r.enforcement,
            "description": r.description,
            "open_violations": open_counts.get(r.sod_rule_no, 0),
            "is_active": bool(r.is_active),
            "status": "ACTIVE" if r.is_active else "INACTIVE",
        }
        for r in rules
    ]
    return ListResponse(
        items=items,
        kpis=[
            KpiCard(label="SoD Rules", value=str(len(items)), sub="Toxic duty combinations", tone="indigo"),
            KpiCard(label="Hard Blocks", value=str(sum(1 for i in items if i["enforcement"] == "BLOCK")), sub="Prevented at assignment", tone="rose"),
            KpiCard(label="Open Violations", value=str(sum(i["open_violations"] for i in items)), sub="Awaiting review", tone="amber"),
        ],
    )


def save_sod_rule(db: Session, actor: User, payload: SodRuleIn, rule_no: int | None, ip: str | None) -> dict:
    cno = actor.company_no
    for perm_no, action in ((payload.perm_a_no, payload.action_a), (payload.perm_b_no, payload.action_b)):
        perm = get_or_404(db, SecPermission, perm_no, cno, "Permission")
        if action not in (perm.supported_actions or []):
            raise HTTPException(status_code=400, detail=f"'{action}' is not supported by {perm.resource_name}.")
    if rule_no is None:
        rule = SecSodRule()
        stamp(rule, actor, created=True)
        db.add(rule)
    else:
        rule = get_or_404(db, SecSodRule, rule_no, cno, "SoD rule")
        stamp(rule, actor, created=False)
    data = payload.model_dump()
    data["is_active"] = flag(data["is_active"])
    for key, value in data.items():
        setattr(rule, key, value)
    flush_or_conflict(db, f"SoD rule '{payload.rule_code}'")
    record_audit(db, actor=actor, company_no=cno, action="SOD_RULE_SAVED", resource="uac.sod-rules",
                 record_id=rule.sod_rule_no, ip_address=ip, after=payload.model_dump())
    db.commit()
    return {"id": rule.sod_rule_no}


def delete_sod_rule(db: Session, actor: User, rule_no: int, ip: str | None) -> None:
    rule = get_or_404(db, SecSodRule, rule_no, actor.company_no, "SoD rule")
    snapshot = {"rule_code": rule.rule_code}
    db.delete(rule)
    record_audit(db, actor=actor, company_no=actor.company_no, action="SOD_RULE_DELETED", resource="uac.roles",
                 record_id=rule_no, ip_address=ip, before=snapshot)
    db.commit()
