"""Centralized RBAC + ABAC Authorization Engine with TTL caching & safe invalidation.

Resolution order (Default-Deny)
-------------------------------
1. Bootstrap administrators (legacy ``app_users.role == 'admin'``) and holders of
   the ``SUPER_ADMIN`` system role are superusers.
2. Active, in-window user role assignments (DIRECT + JIT + temporary) are expanded
   through the role hierarchy (cycle-safe parent traversal, excluding SUPER_ADMIN
   auto-inheritance unless explicitly assigned).
3. Effective role grants = union(ALLOW) minus union(DENY).
4. User-specific permission overrides (``sec_user_permission``, active & in-window):
   - ALLOW adds actions
   - DENY removes actions (explicit DENY always wins)
5. Action aliasing: ``ADD`` and ``CREATE`` are treated symmetrically so existing
   module guards (e.g. ``mm.all-setup:ADD``) work seamlessly alongside ``CREATE``.
6. ABAC scope enforcement: Organization, Branch, Department, Record Ownership, and
   Sensitive Data visibility derived from ``sec_user_organization``, ``sec_user_scope``,
   and ``sec_access_policy``.
"""

from __future__ import annotations

import threading
import time
from collections.abc import Iterable
from dataclasses import dataclass, field

from fastapi import Depends, HTTPException, Request, status
from sqlalchemy import or_
from sqlalchemy.orm import Session

from app.api.deps import get_current_user
from app.core.database import get_db
from app.models.auth import User
from app.models.user_access_control import (
    SecAccessPolicy,
    SecMenuConfig,
    SecPermission,
    SecRole,
    SecRoleMenu,
    SecRolePermission,
    SecUserOrganization,
    SecUserPermission,
    SecUserRole,
    SecUserScope,
)
from app.modules.user_access_control.constants import (
    LEGACY_SUPERUSER_TAG,
    PERM_CODE_ALIASES,
    SUPER_ADMIN_ROLE,
)
from app.modules.user_access_control.services.audit import record_audit
from app.modules.user_access_control.services.bootstrap import ensure_company_baseline
from app.modules.user_access_control.services.common import client_ip, utcnow
from app.modules.user_access_control.services.monitoring import record_security_event

_ACTION_EQUIVALENTS: dict[str, tuple[str, ...]] = {
    "CREATE": ("CREATE", "ADD"),
    "ADD": ("ADD", "CREATE"),
}

# Reverse alias map so granting either legacy or canonical UAC perm code authorizes both
_BIDIR_PERM_ALIASES: dict[str, set[str]] = {}
for _legacy, _canon in PERM_CODE_ALIASES.items():
    _BIDIR_PERM_ALIASES.setdefault(_legacy, set()).add(_canon)
    _BIDIR_PERM_ALIASES.setdefault(_canon, set()).add(_legacy)


# ---------------------------------------------------------------------------
# Thread-safe TTL cache with explicit invalidation
# ---------------------------------------------------------------------------

_CACHE_TTL_SECONDS = 30.0
_cache_lock = threading.Lock()
_access_cache: dict[tuple[int, int], tuple[float, "EffectiveAccess"]] = {}


def invalidate_access_cache(company_no: int | None = None, user_no: int | None = None) -> None:
    """Safely evict cached authorization snapshots after any RBAC/ABAC mutation."""
    with _cache_lock:
        if company_no is None and user_no is None:
            _access_cache.clear()
            return
        keys_to_drop = [
            k
            for k in _access_cache
            if (company_no is None or k[0] == company_no) and (user_no is None or k[1] == user_no)
        ]
        for k in keys_to_drop:
            _access_cache.pop(k, None)


@dataclass
class EffectiveAccess:
    user_no: int
    is_superuser: bool
    roles: list[dict] = field(default_factory=list)
    permissions: dict[str, set[str]] = field(default_factory=dict)
    restricted_menu_routes: set[str] = field(default_factory=set)
    allowed_orgs: set[int] = field(default_factory=set)
    allowed_branches: set[str] = field(default_factory=set)
    allowed_depts: set[int] = field(default_factory=set)
    own_records_only: bool = False
    hide_sensitive_fields: bool = False

    def can(self, perm_code: str, action: str = "VIEW") -> bool:
        if self.is_superuser:
            return True
        candidates = _ACTION_EQUIVALENTS.get(action, (action,))
        codes_to_check = [perm_code, *_BIDIR_PERM_ALIASES.get(perm_code, ())]
        for code in codes_to_check:
            granted = self.permissions.get(code)
            if granted and any(act in granted for act in candidates):
                return True
        return False

    def can_access_org_branch(
        self,
        *,
        org_no: int | None = None,
        branch_code: str | None = None,
        dept_no: int | None = None,
        owner_user_no: int | None = None,
    ) -> bool:
        """ABAC data isolation evaluator (Organization / Branch / Dept / Ownership)."""
        if self.is_superuser:
            return True
        if org_no is not None and self.allowed_orgs and int(org_no) not in self.allowed_orgs:
            return False
        if branch_code and self.allowed_branches and branch_code not in self.allowed_branches:
            return False
        if dept_no is not None and self.allowed_depts and int(dept_no) not in self.allowed_depts:
            return False
        if self.own_records_only and owner_user_no is not None and int(owner_user_no) != int(self.user_no):
            return False
        return True


def active_role_nos(db: Session, company_no: int, user_no: int) -> list[int]:
    now = utcnow()
    rows = (
        db.query(SecUserRole.role_no)
        .join(SecRole, SecRole.role_no == SecUserRole.role_no)
        .filter(
            SecUserRole.company_no == company_no,
            SecUserRole.user_no == user_no,
            SecUserRole.is_active == 1,
            SecRole.is_active == 1,
            SecRole.deleted_at.is_(None),
            or_(SecUserRole.valid_from.is_(None), SecUserRole.valid_from <= now),
            or_(SecUserRole.valid_until.is_(None), SecUserRole.valid_until > now),
        )
        .distinct()
        .all()
    )
    return [r[0] for r in rows]


def expand_role_hierarchy(db: Session, company_no: int, role_nos: Iterable[int]) -> list[int]:
    """Include child/inherited role hierarchy safely without cycles.

    Note: Higher-privilege roles (e.g. SECURITY_ADMIN) inherit permissions from
    descendant roles ONLY when configured explicitly; we never auto-escalate up
    to SUPER_ADMIN from parent_role_no.
    """
    direct = list(dict.fromkeys(role_nos))
    if not direct:
        return []
    all_roles = (
        db.query(SecRole.role_no, SecRole.parent_role_no, SecRole.role_code)
        .filter(SecRole.company_no == company_no, SecRole.is_active == 1, SecRole.deleted_at.is_(None))
        .all()
    )
    children_by_parent: dict[int, list[int]] = {}
    code_by_no: dict[int, str] = {}
    for rno, pno, rcode in all_roles:
        code_by_no[rno] = rcode
        if pno is not None:
            children_by_parent.setdefault(pno, []).append(rno)

    visited: set[int] = set(direct)
    queue = list(direct)
    while queue:
        cur = queue.pop(0)
        for child in children_by_parent.get(cur, []):
            if child not in visited and code_by_no.get(child) != SUPER_ADMIN_ROLE:
                visited.add(child)
                queue.append(child)
    return list(visited)


def collect_grants(db: Session, role_nos: Iterable[int]) -> dict[int, set[str]]:
    """Resolve {perm_no: actions} for a set of roles (ALLOW minus DENY)."""
    role_nos = list(role_nos)
    if not role_nos:
        return {}
    allowed: dict[int, set[str]] = {}
    denied: dict[int, set[str]] = {}
    grants = (
        db.query(SecRolePermission)
        .filter(SecRolePermission.role_no.in_(role_nos), SecRolePermission.is_active == 1)
        .all()
    )
    for g in grants:
        target = denied if g.effect == "DENY" else allowed
        target.setdefault(g.perm_no, set()).update(g.actions or [])
    for perm_no, deny_actions in denied.items():
        if perm_no in allowed:
            allowed[perm_no] = set() if not deny_actions else allowed[perm_no] - deny_actions
    return {k: v for k, v in allowed.items() if v}


def apply_user_overrides(
    db: Session,
    company_no: int,
    user_no: int,
    base_grants: dict[int, set[str]],
) -> dict[int, set[str]]:
    """Apply active, in-window ``sec_user_permission`` ALLOW/DENY overrides."""
    now = utcnow()
    overrides = (
        db.query(SecUserPermission)
        .filter(
            SecUserPermission.company_no == company_no,
            SecUserPermission.user_no == user_no,
            SecUserPermission.is_active == 1,
            or_(SecUserPermission.valid_from.is_(None), SecUserPermission.valid_from <= now),
            or_(SecUserPermission.valid_until.is_(None), SecUserPermission.valid_until > now),
        )
        .all()
    )
    if not overrides:
        return base_grants

    result: dict[int, set[str]] = {k: set(v) for k, v in base_grants.items()}
    denies: list[SecUserPermission] = []
    for ov in overrides:
        if ov.effect == "ALLOW":
            result.setdefault(ov.perm_no, set()).update(ov.actions or [])
        else:
            denies.append(ov)
    for ov in denies:
        if ov.perm_no in result:
            deny_acts = set(ov.actions or [])
            result[ov.perm_no] = set() if not deny_acts else result[ov.perm_no] - deny_acts
    return {k: v for k, v in result.items() if v}


def _resolve_restricted_routes(db: Session, company_no: int, user_no: int, role_nos: list[int]) -> set[str]:
    """Compute menu routes explicitly restricted by ``sec_role_menu`` for user or roles."""
    restricted_menu_nos: set[int] = set()
    if role_nos:
        role_rows = (
            db.query(SecRoleMenu)
            .filter(
                SecRoleMenu.company_no == company_no,
                SecRoleMenu.role_no.in_(role_nos),
                SecRoleMenu.is_active == 1,
            )
            .all()
        )
        for r in role_rows:
            if r.is_restricted == 1 or r.can_view == 0:
                restricted_menu_nos.add(r.menu_no)
    user_rows = (
        db.query(SecRoleMenu)
        .filter(
            SecRoleMenu.company_no == company_no,
            SecRoleMenu.user_no == user_no,
            SecRoleMenu.is_active == 1,
        )
        .all()
    )
    for u in user_rows:
        if u.is_restricted == 1 or u.can_view == 0:
            restricted_menu_nos.add(u.menu_no)
        elif u.can_view == 1 and u.menu_no in restricted_menu_nos:
            restricted_menu_nos.discard(u.menu_no)

    if not restricted_menu_nos:
        return set()
    routes = (
        db.query(SecMenuConfig.route_path)
        .filter(SecMenuConfig.menu_no.in_(restricted_menu_nos), SecMenuConfig.route_path.isnot(None))
        .all()
    )
    return {r[0] for r in routes if r[0]}


def _resolve_abac_scopes(
    db: Session,
    company_no: int,
    user_no: int,
) -> tuple[set[int], set[str], set[int], bool, bool]:
    now = utcnow()
    org_rows = (
        db.query(SecUserOrganization)
        .filter(
            SecUserOrganization.company_no == company_no,
            SecUserOrganization.user_no == user_no,
            SecUserOrganization.is_active == 1,
            or_(SecUserOrganization.valid_from.is_(None), SecUserOrganization.valid_from <= now),
            or_(SecUserOrganization.valid_until.is_(None), SecUserOrganization.valid_until > now),
        )
        .all()
    )
    allowed_orgs: set[int] = {int(company_no)}
    allowed_branches: set[str] = set()
    allowed_depts: set[int] = set()
    own_records_only = False

    for row in org_rows:
        allowed_orgs.add(int(row.org_no))
        if row.branch_code:
            allowed_branches.add(row.branch_code)
        if row.dept_no is not None:
            allowed_depts.add(int(row.dept_no))
        if row.access_level == "OWN_RECORDS":
            own_records_only = True

    legacy_scopes = (
        db.query(SecUserScope.dept_no)
        .filter(
            SecUserScope.company_no == company_no,
            SecUserScope.user_no == user_no,
            SecUserScope.is_active == 1,
        )
        .all()
    )
    for (dept_no,) in legacy_scopes:
        allowed_depts.add(int(dept_no))

    policies = (
        db.query(SecAccessPolicy)
        .filter(
            SecAccessPolicy.company_no == company_no,
            SecAccessPolicy.is_active == 1,
            SecAccessPolicy.is_enforced == 1,
            SecAccessPolicy.policy_type.in_(["RECORD_OWNERSHIP", "SENSITIVE_DATA"]),
        )
        .all()
    )
    hide_sensitive = False
    for pol in policies:
        cfg = pol.config_json or {}
        if pol.policy_type == "RECORD_OWNERSHIP" and cfg.get("enforce_owner_only"):
            own_records_only = True
        if pol.policy_type == "SENSITIVE_DATA" and cfg.get("mask_sensitive_fields"):
            hide_sensitive = True

    return allowed_orgs, allowed_branches, allowed_depts, own_records_only, hide_sensitive


def resolve_effective_access(db: Session, user: User, *, use_cache: bool = True) -> EffectiveAccess:
    cache_key = (int(user.company_no), int(user.user_no))
    if use_cache:
        with _cache_lock:
            cached = _access_cache.get(cache_key)
            if cached and cached[0] > time.monotonic():
                return cached[1]

    direct_role_nos = active_role_nos(db, user.company_no, user.user_no)
    roles = db.query(SecRole).filter(SecRole.role_no.in_(direct_role_nos)).all() if direct_role_nos else []
    role_dicts = [{"role_no": r.role_no, "role_code": r.role_code, "role_name": r.role_name} for r in roles]

    is_superuser = (user.role or "").lower() == LEGACY_SUPERUSER_TAG or any(
        r.role_code == SUPER_ADMIN_ROLE for r in roles
    )
    allowed_orgs, allowed_branches, allowed_depts, own_only, hide_sensitive = _resolve_abac_scopes(
        db, user.company_no, user.user_no
    )

    if is_superuser:
        eff = EffectiveAccess(
            user_no=user.user_no,
            is_superuser=True,
            roles=role_dicts,
            permissions={},
            allowed_orgs=allowed_orgs,
            allowed_branches=allowed_branches,
            allowed_depts=allowed_depts,
            own_records_only=False,
            hide_sensitive_fields=False,
        )
    else:
        effective_role_nos = expand_role_hierarchy(db, user.company_no, direct_role_nos)
        role_grants = collect_grants(db, effective_role_nos)
        final_grants = apply_user_overrides(db, user.company_no, user.user_no, role_grants)
        codes = (
            dict(
                db.query(SecPermission.perm_no, SecPermission.perm_code)
                .filter(SecPermission.perm_no.in_(final_grants), SecPermission.is_active == 1)
                .all()
            )
            if final_grants
            else {}
        )
        permissions = {codes[p]: actions for p, actions in final_grants.items() if p in codes}
        restricted_routes = _resolve_restricted_routes(db, user.company_no, user.user_no, effective_role_nos)
        eff = EffectiveAccess(
            user_no=user.user_no,
            is_superuser=False,
            roles=role_dicts,
            permissions=permissions,
            restricted_menu_routes=restricted_routes,
            allowed_orgs=allowed_orgs,
            allowed_branches=allowed_branches,
            allowed_depts=allowed_depts,
            own_records_only=own_only,
            hide_sensitive_fields=hide_sensitive,
        )

    with _cache_lock:
        _access_cache[cache_key] = (time.monotonic() + _CACHE_TTL_SECONDS, eff)
    return eff


def check_data_scope(
    db: Session,
    user: User,
    *,
    org_no: int | None = None,
    branch_code: str | None = None,
    dept_no: int | None = None,
    owner_user_no: int | None = None,
    resource: str = "data",
    ip_address: str | None = None,
) -> None:
    """Enforce ABAC org/branch/dept/ownership isolation; raises HTTP 403 on violation."""
    eff = resolve_effective_access(db, user)
    if not eff.can_access_org_branch(
        org_no=org_no,
        branch_code=branch_code,
        dept_no=dept_no,
        owner_user_no=owner_user_no,
    ):
        record_security_event(
            db,
            company_no=user.company_no,
            event_type="CROSS_SCOPE_ACCESS_DENIED",
            severity="HIGH",
            summary=f"User {user.email} attempted out-of-scope access on {resource} (org={org_no}, branch={branch_code}, dept={dept_no}).",
            user=user,
            ip_address=ip_address,
            details={"org_no": org_no, "branch_code": branch_code, "dept_no": dept_no, "resource": resource},
            commit=True,
        )
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Access denied: record falls outside your authorized organization, branch, or department scope.",
        )


def require_permission(perm_code: str, action: str = "VIEW"):
    """FastAPI dependency factory enforcing ``perm_code:action`` server-side (default-deny)."""

    def guard(
        request: Request,
        current_user: User = Depends(get_current_user),
        db: Session = Depends(get_db),
    ) -> User:
        ensure_company_baseline(db, current_user)
        if not resolve_effective_access(db, current_user).can(perm_code, action):
            ip = client_ip(request)
            ua = request.headers.get("user-agent", "")
            record_audit(
                db,
                actor=current_user,
                company_no=current_user.company_no,
                action="ACCESS_DENIED",
                resource=perm_code,
                outcome="DENIED",
                ip_address=ip,
                user_agent=ua,
                after={"required_action": action, "path": request.url.path, "method": request.method},
            )
            record_security_event(
                db,
                company_no=current_user.company_no,
                event_type="UNAUTHORIZED_ACCESS",
                severity="MEDIUM",
                summary=f"Unauthorized API request ({action} on {perm_code}) by {current_user.email} at {request.url.path}.",
                user=current_user,
                module_code=perm_code.split(".", 1)[0].upper(),
                ip_address=ip,
                device_info=ua,
                details={"perm_code": perm_code, "action": action, "path": request.url.path},
                commit=False,
            )
            db.commit()
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail=f"You do not have '{action}' permission on '{perm_code}'.",
            )
        return current_user

    return guard
