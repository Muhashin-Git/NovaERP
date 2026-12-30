"""Permission & dynamic navigation catalog auto-sync.

Synchronizes ``sec_permission`` and ``sec_menu_config`` for all ERP modules
and prunes obsolete built-in UAC menu/permission entries.
"""

from __future__ import annotations

from collections.abc import Iterator
from typing import Any

from sqlalchemy.orm import Session

from app.models.user_access_control import (
    SecMenuConfig,
    SecPermission,
    SecRole,
    SecRolePermission,
    SecUserPermission,
)
from app.modules.material_management.service import MATERIAL_MANAGEMENT_MENU
from app.modules.procurement.service import PROCUREMENT_MENU
from app.modules.user_access_control.constants import (
    CATEGORY_ACTIONS,
    PERM_CODE_ALIASES,
    SCREEN_TITLES,
    UAC_MENU_SECTIONS,
    USER_ACCESS_CONTROL_MENU,
    form_perm,
    report_perm,
)

_SALES_MENU = {"forms": {"setup": [], "transaction": ["point-of-sales"]}, "reports": []}
_PAYMENTS_MENU = {"forms": {"setup": [], "transaction": ["payments"]}, "reports": []}
_ECOMMERCE_MENU = {"forms": {"setup": [], "transaction": ["ecommerce"]}, "reports": []}
_AI_MENU = {"forms": {"setup": [], "transaction": ["ai-copilot"]}, "reports": []}
_INTEGRATIONS_MENU = {"forms": {"setup": [], "transaction": ["integrations"]}, "reports": []}
_VENDOR_PORTAL_MENU = {"forms": {"setup": [], "transaction": ["vendor-portal"]}, "reports": []}

# (module_code, permission prefix, module label, menu definition)
CATALOG_MODULES: list[tuple[str, str, str, dict]] = [
    ("MM", "mm", "Material Management", MATERIAL_MANAGEMENT_MENU),
    ("PR", "pr", "Procurement", PROCUREMENT_MENU),
    ("SL", "sl", "Sales", _SALES_MENU),
    ("PAY", "pay", "Payments", _PAYMENTS_MENU),
    ("ECOM", "ecom", "E-Commerce", _ECOMMERCE_MENU),
    ("AI", "ai", "AI Copilot & OCR", _AI_MENU),
    ("INT", "int", "Omnichannel Integrations", _INTEGRATIONS_MENU),
    ("VP", "vp", "Vendor Portal", _VENDOR_PORTAL_MENU),
    ("UAC", "uac", "User & Security Control", USER_ACCESS_CONTROL_MENU),
]

MODULE_LABELS = {code: label for code, _, label, _ in CATALOG_MODULES}

_ACRONYMS = {
    "Po": "PO",
    "Qa": "QA",
    "Pos": "POS",
    "Grn": "GRN",
    "Avg": "AVG",
    "Sod": "SoD",
    "Jit": "JIT",
    "Mfa": "MFA",
    "Org": "Org",
}

_SENSITIVE_SLUGS = {
    "po-verify",
    "payment-verify",
    "payment-refund",
    "stock-adjustment",
    "reconciliation",
    "users",
    "org-branch-scope",
    "roles",
    "permission-matrix",
    "security-policy",
    "access-requests",
}

_MODULE_BASE_ROUTES: dict[str, str] = {
    "MM": "/material-management",
    "PR": "/procurement",
    "SL": "/sales",
    "PAY": "/payments",
    "ECOM": "/ecommerce",
    "AI": "/ai-copilot",
    "INT": "/integrations",
    "VP": "/vendor-portal",
    "UAC": "/user-access-control",
}


def _humanize(slug: str) -> str:
    if slug in SCREEN_TITLES:
        return SCREEN_TITLES[slug]
    return " ".join(_ACRONYMS.get(w.title(), w.title()) for w in slug.split("-"))


def _menu_route(module_code: str, category: str, slug: str) -> str:
    base = _MODULE_BASE_ROUTES.get(module_code, f"/{module_code.lower()}")
    if module_code in ("PAY", "ECOM", "AI", "INT", "VP"):
        return base
    if category == "reports":
        return f"{base}/reports/{slug}"
    return f"{base}/forms/{category}/{slug}"


def iter_catalog() -> Iterator[dict[str, Any]]:
    for module_code, prefix, _label, menu in CATALOG_MODULES:
        forms = menu.get("forms", {})
        for category in ("setup", "transaction"):
            for slug in forms.get(category, []):
                yield {
                    "perm_code": form_perm(slug, prefix),
                    "module_code": module_code,
                    "category": category,
                    "resource_name": _humanize(slug),
                    "screen_code": slug,
                    "supported_actions": CATEGORY_ACTIONS[category],
                    "is_sensitive": 1 if slug in _SENSITIVE_SLUGS else 0,
                }
        for slug in menu.get("reports", []):
            yield {
                "perm_code": report_perm(slug, prefix),
                "module_code": module_code,
                "category": "reports",
                "resource_name": f"{_humanize(slug)} (Report)" if module_code != "UAC" else _humanize(slug),
                "screen_code": slug,
                "supported_actions": CATEGORY_ACTIONS["reports"],
                "is_sensitive": 0,
            }


def iter_menu_entries() -> Iterator[dict[str, Any]]:
    order = 10
    for module_code, prefix, _label, menu in CATALOG_MODULES:
        if module_code == "UAC":
            for sec in UAC_MENU_SECTIONS:
                for slug, label, cat in sec["items"]:
                    pcode = report_perm(slug, prefix) if cat == "reports" else form_perm(slug, prefix)
                    yield {
                        "module_code": module_code,
                        "category": cat,
                        "slug": slug,
                        "display_label": label,
                        "route_path": _menu_route(module_code, cat, slug),
                        "perm_code": pcode,
                        "sort_order": order,
                        "is_visible": 1,
                    }
                    order += 10
            continue

        forms = menu.get("forms", {})
        for category in ("setup", "transaction"):
            for slug in forms.get(category, []):
                yield {
                    "module_code": module_code,
                    "category": "standalone" if module_code in ("PAY", "ECOM", "AI", "INT", "VP") else category,
                    "slug": slug,
                    "display_label": _humanize(slug),
                    "route_path": _menu_route(module_code, category, slug),
                    "perm_code": form_perm(slug, prefix),
                    "sort_order": order,
                    "is_visible": 1,
                }
                order += 10
        for slug in menu.get("reports", []):
            yield {
                "module_code": module_code,
                "category": "reports",
                "slug": slug,
                "display_label": _humanize(slug),
                "route_path": _menu_route(module_code, "reports", slug),
                "perm_code": report_perm(slug, prefix),
                "sort_order": order,
                "is_visible": 1,
            }
            order += 10


def sync_permission_catalog(db: Session, company_no: int, actor_no: int | None = None) -> int:
    """Insert new catalog entries and menu config rows; deactivate obsolete UAC bloat."""
    existing = {
        p.perm_code: p
        for p in db.query(SecPermission).filter(SecPermission.company_no == company_no).all()
    }
    canonical_uac_perms: set[str] = set()
    inserted = 0
    for entry in iter_catalog():
        if entry["module_code"] == "UAC":
            canonical_uac_perms.add(entry["perm_code"])
        current = existing.get(entry["perm_code"])
        if current is None:
            db.add(SecPermission(**entry, created_by=actor_no, company_no=company_no))
            inserted += 1
        else:
            if list(current.supported_actions or []) != entry["supported_actions"]:
                current.supported_actions = entry["supported_actions"]
            if not current.screen_code:
                current.screen_code = entry["screen_code"]
            if entry["module_code"] == "UAC":
                current.resource_name = entry["resource_name"]
                current.is_active = 1

    db.flush()

    # Refresh map after inserting new canonical permissions
    perms_by_code = {
        p.perm_code: p
        for p in db.query(SecPermission).filter(SecPermission.company_no == company_no).all()
    }

    # Load existing role grants into an in-memory map keyed by (role_no, perm_no)
    # to safely respect uq_sec_role_permission while migrating legacy aliases.
    all_role_grants = (
        db.query(SecRolePermission)
        .filter(SecRolePermission.company_no == company_no)
        .all()
    )
    role_perm_map: dict[tuple[int, int], SecRolePermission] = {
        (rp.role_no, rp.perm_no): rp for rp in all_role_grants
    }

    for legacy_code, canon_code in PERM_CODE_ALIASES.items():
        legacy_perm = perms_by_code.get(legacy_code)
        canon_perm = perms_by_code.get(canon_code)
        if not legacy_perm or not canon_perm or legacy_perm.perm_no == canon_perm.perm_no:
            continue

        legacy_grants = [
            rp
            for rp in all_role_grants
            if rp.perm_no == legacy_perm.perm_no and rp.is_active == 1
        ]
        for lg in legacy_grants:
            key = (lg.role_no, canon_perm.perm_no)
            existing_canon = role_perm_map.get(key)
            if existing_canon is not None:
                if existing_canon.effect == lg.effect or existing_canon.is_active == 0:
                    merged = list(dict.fromkeys([*(existing_canon.actions or []), *(lg.actions or [])]))
                    existing_canon.actions = merged
                    existing_canon.effect = lg.effect
                    existing_canon.is_active = 1
            else:
                new_rp = SecRolePermission(
                    role_no=lg.role_no,
                    perm_no=canon_perm.perm_no,
                    actions=list(lg.actions or []),
                    effect=lg.effect,
                    created_by=actor_no,
                    company_no=company_no,
                )
                db.add(new_rp)
                role_perm_map[key] = new_rp
            lg.is_active = 0

        legacy_user_grants = (
            db.query(SecUserPermission)
            .filter(
                SecUserPermission.company_no == company_no,
                SecUserPermission.perm_no == legacy_perm.perm_no,
                SecUserPermission.is_active == 1,
            )
            .all()
        )
        for lug in legacy_user_grants:
            lug.perm_no = canon_perm.perm_no

    # Ensure built-in SECURITY_ADMIN and SECURITY_AUDITOR roles always have grants
    # for all active canonical UAC permissions (including uac.org-branch-scope).
    system_uac_roles = {
        r.role_code: r
        for r in db.query(SecRole)
        .filter(
            SecRole.company_no == company_no,
            SecRole.role_code.in_(["SECURITY_ADMIN", "SECURITY_AUDITOR"]),
            SecRole.is_active == 1,
            SecRole.deleted_at.is_(None),
        )
        .all()
    }
    if system_uac_roles:
        active_uac_perms = [
            p
            for p in perms_by_code.values()
            if p.module_code == "UAC" and p.perm_code in canonical_uac_perms and p.is_active == 1
        ]
        for rcode, role_obj in system_uac_roles.items():
            for p in active_uac_perms:
                key = (role_obj.role_no, p.perm_no)
                existing_rp = role_perm_map.get(key)
                if existing_rp is not None and existing_rp.is_active == 1:
                    continue
                acts = (
                    list(p.supported_actions or ["VIEW"])
                    if rcode == "SECURITY_ADMIN"
                    else (["VIEW", "EXPORT", "PRINT", "DOWNLOAD"] if p.category == "reports" else ["VIEW"])
                )
                if existing_rp is not None:
                    existing_rp.actions = acts
                    existing_rp.effect = "ALLOW"
                    existing_rp.is_active = 1
                else:
                    new_rp = SecRolePermission(
                        role_no=role_obj.role_no,
                        perm_no=p.perm_no,
                        actions=acts,
                        effect="ALLOW",
                        created_by=actor_no,
                        company_no=company_no,
                    )
                    db.add(new_rp)
                    role_perm_map[key] = new_rp

    legacy_uac_codes = set(PERM_CODE_ALIASES.keys()) | {
        "uac.approval-matrix",
        "uac.approval-delegation",
        "uac.access-review-campaigns",
    }
    for pcode, perm_row in perms_by_code.items():
        if perm_row.module_code == "UAC" and pcode in legacy_uac_codes and pcode not in canonical_uac_perms:
            perm_row.is_active = 0

    existing_menus_by_route = {
        m.route_path: m
        for m in db.query(SecMenuConfig).filter(SecMenuConfig.company_no == company_no).all()
    }
    canonical_uac_routes: set[str] = set()
    for m_entry in iter_menu_entries():
        if m_entry["module_code"] == "UAC":
            canonical_uac_routes.add(m_entry["route_path"])
        if m_entry["route_path"] not in existing_menus_by_route:
            db.add(SecMenuConfig(**m_entry, created_by=actor_no, company_no=company_no))

    for route, m_row in existing_menus_by_route.items():
        if m_row.module_code == "UAC" and route not in canonical_uac_routes:
            db.delete(m_row)

    db.flush()
    return inserted
