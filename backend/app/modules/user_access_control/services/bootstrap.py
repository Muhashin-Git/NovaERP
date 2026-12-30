"""Database bootstrap and idempotent per-tenant baseline provisioning."""

from __future__ import annotations

import logging

from sqlalchemy import text
from sqlalchemy.engine import Engine
from sqlalchemy.orm import Session

from app.core.database import Base
from app.models.auth import Company, User
from app.models.user_access_control import (
    UAC_TABLES,
    SecAccessPolicy,
    SecMfaConfig,
    SecPermission,
    SecRole,
    SecRolePermission,
    SecSodRule,
    SecUser,
    SecUserOrganization,
    SecUserRole,
)
from app.modules.user_access_control.constants import LEGACY_SUPERUSER_TAG, SUPER_ADMIN_ROLE
from app.modules.user_access_control.services.audit import record_audit
from app.modules.user_access_control.services.catalog import sync_permission_catalog

logger = logging.getLogger("novaerp.uac")

_AUDIT_IMMUTABILITY_DDL = (
    """
    CREATE OR REPLACE FUNCTION sec_audit_log_immutable() RETURNS trigger AS $$
    BEGIN
        RAISE EXCEPTION 'sec_audit_log is append-only (% blocked)', TG_OP;
    END;
    $$ LANGUAGE plpgsql
    """,
    "DROP TRIGGER IF EXISTS trg_sec_audit_log_immutable ON sec_audit_log",
    """
    CREATE TRIGGER trg_sec_audit_log_immutable
        BEFORE UPDATE OR DELETE ON sec_audit_log
        FOR EACH ROW EXECUTE FUNCTION sec_audit_log_immutable()
    """,
)

# role_code -> (name, description, is_system, parent_code, role_level)
_BASELINE_ROLES: dict[str, tuple[str, str, int, str | None, int]] = {
    SUPER_ADMIN_ROLE: ("Super Administrator", "Unrestricted tenant administration (bypasses RBAC).", 1, None, 1),
    "SECURITY_ADMIN": ("Security Administrator", "Manages users, roles, policies, menus and governance.", 1, SUPER_ADMIN_ROLE, 2),
    "SECURITY_AUDITOR": ("Security Auditor", "Read-only access to security configuration, logs and reports.", 1, SUPER_ADMIN_ROLE, 5),
    "STORE_MANAGER": ("Store Manager", "Operates assigned stores: receipts, issues, QA and audits.", 0, "SECURITY_ADMIN", 10),
    "PROCUREMENT_OFFICER": ("Procurement Officer", "Prepares RFQs, comparisons, purchase orders and invoices.", 0, "SECURITY_ADMIN", 10),
    "PROCUREMENT_MANAGER": ("Procurement Manager", "Verifies purchase orders within approval limits.", 0, "SECURITY_ADMIN", 8),
    "FINANCE_APPROVER": ("Finance Approver", "Verifies supplier payments and high-value orders.", 0, "SECURITY_ADMIN", 7),
}

_SOD_RULES = (
    ("SOD-PR-01", "PO preparer cannot verify purchase orders", "pr.purchase-order", "ADD", "pr.po-verify", "VERIFY", "CRITICAL", "BLOCK"),
    ("SOD-PR-02", "Payment maker cannot verify payments", "pr.payment-refund", "ADD", "pr.payment-verify", "VERIFY", "CRITICAL", "BLOCK"),
    ("SOD-MM-01", "Goods receiver cannot post QA stock", "mm.goods-received-from-supplier", "ADD", "mm.quality-assurance", "APPROVE", "HIGH", "BLOCK"),
    ("SOD-MM-02", "Requisitioner should not verify requisitions", "mm.internal-requisition", "ADD", "mm.requisition-verify", "VERIFY", "HIGH", "WARN"),
    ("SOD-UAC-01", "User administrator should not self-approve access requests", "uac.users", "CREATE", "uac.access-requests", "APPROVE", "MEDIUM", "WARN"),
)

_DEFAULT_ACCESS_POLICIES: list[tuple[str, str, str, str, dict]] = [
    (
        "POL-AUTH-DEFAULT",
        "Enterprise Authentication & Session Policy",
        "AUTH_POLICY",
        "Controls login identifiers, JWT lifetimes, session idle/absolute timeouts, concurrent logins, and device trust.",
        {
            "allow_username_login": True,
            "allow_email_login": True,
            "access_token_minutes": 60,
            "refresh_token_days": 7,
            "idle_timeout_minutes": 30,
            "absolute_session_hours": 24,
            "max_concurrent_sessions": 5,
            "device_trust_days": 30,
        },
    ),
    (
        "POL-PWD-DEFAULT",
        "Enterprise Password & Lockout Policy",
        "PASSWORD_POLICY",
        "NIST 800-63B / OWASP ASVS password complexity, history reuse block, expiration and lockout controls.",
        {
            "min_password_length": 12,
            "require_uppercase": True,
            "require_lowercase": True,
            "require_digit": True,
            "require_symbol": True,
            "password_history_count": 5,
            "password_expiry_days": 90,
            "force_first_login_change": True,
            "max_failed_attempts": 5,
            "lockout_minutes": 15,
        },
    ),
    (
        "POL-MFA-DEFAULT",
        "Multi-Factor Authentication Policy",
        "MFA_POLICY",
        "Controls Email OTP, Authenticator App (TOTP RFC 6238), and one-time Recovery Codes.",
        {
            "mfa_mode": "NEW_DEVICE",
            "allow_email_otp": True,
            "allow_totp": True,
            "require_mfa_for_privileged_roles": True,
            "totp_issuer": "NovaERP",
        },
    ),
    (
        "POL-DATA-ORG",
        "Strict Organization Isolation",
        "ORG_DATA",
        "Prevents cross-organization data queries across tenants.",
        {"strict_org_isolation": True, "allow_cross_org_superadmin": False, "rls_enabled": True},
    ),
    (
        "POL-DATA-BRANCH",
        "Branch-Level Data Scope",
        "BRANCH_DATA",
        "Restricts operational data to user's assigned branch(es) in sec_user_organization.",
        {"enforce_branch_scope": True, "default_branch_code": "HQ", "allow_multi_branch": True},
    ),
    (
        "POL-DATA-DEPT",
        "Department-Level Access Isolation",
        "DEPT_DATA",
        "Enforces department and store scoping for operational transactions.",
        {"enforce_department_scope": True, "inherit_sub_departments": True},
    ),
    (
        "POL-DATA-OWNERSHIP",
        "Record Ownership Protection",
        "RECORD_OWNERSHIP",
        "Restricts edit/delete operations to record owners when access_level is OWN_RECORDS.",
        {"enforce_owner_only": False, "allow_manager_override": True},
    ),
]

_ready_companies: set[int] = set()


def install_database_objects(engine: Engine) -> None:
    """Create UAC tables (if missing) and the audit immutability trigger."""
    Base.metadata.create_all(bind=engine, tables=UAC_TABLES, checkfirst=True)
    with engine.begin() as conn:
        for ddl in _AUDIT_IMMUTABILITY_DDL:
            conn.execute(text(ddl))


def _ensure_default_policies(db: Session, company_no: int, actor_no: int | None) -> None:
    existing = {
        p.policy_code
        for p in db.query(SecAccessPolicy.policy_code)
        .filter(SecAccessPolicy.company_no == company_no)
        .all()
    }
    for code, name, ptype, desc, cfg in _DEFAULT_ACCESS_POLICIES:
        if code not in existing:
            db.add(
                SecAccessPolicy(
                    policy_code=code,
                    policy_name=name,
                    policy_type=ptype,
                    description=desc,
                    config_json=cfg,
                    is_enforced=1,
                    priority=100,
                    created_by=actor_no,
                    company_no=company_no,
                )
            )
    db.flush()


def _ensure_identity_records(db: Session, company_no: int, actor_no: int | None) -> None:
    """Ensure existing app_users have matching sec_user, sec_user_organization, and sec_mfa_config."""
    users = db.query(User).filter(User.company_no == company_no, User.role != "bot").all()
    comp = db.query(Company).filter(Company.company_no == company_no).first()
    org_name = comp.company_name if comp else "NovaERP"

    existing_sec = {r[0] for r in db.query(SecUser.user_no).filter(SecUser.company_no == company_no).all()}
    existing_org = {r[0] for r in db.query(SecUserOrganization.user_no).filter(SecUserOrganization.company_no == company_no).all()}
    existing_mfa = {r[0] for r in db.query(SecMfaConfig.user_no).filter(SecMfaConfig.company_no == company_no).all()}

    for u in users:
        if u.user_no not in existing_sec:
            base = (u.email.split("@", 1)[0] or f"user{u.user_no}").lower()[:60]
            uname = base
            if db.query(SecUser).filter(SecUser.username == uname).first():
                uname = f"{base}_{u.user_no}"
            db.add(
                SecUser(
                    user_no=u.user_no,
                    username=uname,
                    email=u.email.lower(),
                    account_status="ACTIVE" if u.is_active == 1 else "INACTIVE",
                    last_login_at=u.last_login_at,
                    password_changed_at=u.created_at,
                    created_by=actor_no,
                    company_no=company_no,
                )
            )
        if u.user_no not in existing_org:
            db.add(
                SecUserOrganization(
                    user_no=u.user_no,
                    org_no=company_no,
                    org_name=org_name,
                    branch_code="HQ",
                    branch_name="Headquarters",
                    access_level="ORG" if (u.role or "").lower() == LEGACY_SUPERUSER_TAG else "BRANCH",
                    is_default=1,
                    created_by=actor_no,
                    company_no=company_no,
                )
            )
        if u.user_no not in existing_mfa:
            db.add(
                SecMfaConfig(
                    user_no=u.user_no,
                    email_otp_enabled=1,
                    totp_enabled=0,
                    preferred_method="EMAIL_OTP",
                    created_by=actor_no,
                    company_no=company_no,
                )
            )
    db.flush()


def _role_grants(perms: dict[str, SecPermission]) -> dict[str, list[tuple[str, list[str], str]]]:
    def matching(prefix: str, categories: tuple[str, ...]) -> list[SecPermission]:
        return [p for c, p in perms.items() if c.startswith(prefix) and p.category in categories]

    grants: dict[str, list[tuple[str, list[str], str]]] = {r: [] for r in _BASELINE_ROLES}
    for p in matching("uac.", ("setup", "transaction", "reports")):
        grants["SECURITY_ADMIN"].append((p.perm_code, list(p.supported_actions), "ALLOW"))
        auditor_actions = ["VIEW", "EXPORT", "PRINT", "DOWNLOAD"] if p.category == "reports" else ["VIEW"]
        grants["SECURITY_AUDITOR"].append((p.perm_code, auditor_actions, "ALLOW"))
    for p in matching("mm.", ("transaction",)):
        grants["STORE_MANAGER"].append((p.perm_code, ["VIEW", "CREATE", "ADD", "EDIT", "APPROVE", "PRINT"], "ALLOW"))
    for p in matching("mm.", ("setup", "reports")):
        grants["STORE_MANAGER"].append((p.perm_code, ["VIEW"], "ALLOW"))
    for p in matching("pr.", ("transaction",)):
        if p.perm_code in ("pr.po-verify", "pr.payment-verify"):
            continue
        grants["PROCUREMENT_OFFICER"].append((p.perm_code, ["VIEW", "CREATE", "ADD", "EDIT", "PRINT"], "ALLOW"))
    grants["PROCUREMENT_OFFICER"].append(("pr.po-verify", [], "DENY"))
    grants["PROCUREMENT_MANAGER"] += [
        ("pr.po-verify", ["VIEW", "VERIFY", "APPROVE", "REJECT"], "ALLOW"),
        ("pr.purchase-order", ["VIEW", "PRINT"], "ALLOW"),
    ]
    grants["FINANCE_APPROVER"] += [
        ("pr.payment-verify", ["VIEW", "VERIFY", "APPROVE", "REJECT"], "ALLOW"),
        ("pr.invoice-entry", ["VIEW"], "ALLOW"),
    ]
    return grants


def _seed_company(db: Session, actor: User) -> None:
    cno = actor.company_no
    uid = actor.user_no
    sync_permission_catalog(db, cno, uid)
    _ensure_default_policies(db, cno, uid)
    _ensure_identity_records(db, cno, uid)

    perms = {p.perm_code: p for p in db.query(SecPermission).filter(SecPermission.company_no == cno).all()}

    roles: dict[str, SecRole] = {}
    for code, (name, desc, is_system, _parent, level) in _BASELINE_ROLES.items():
        role = SecRole(
            role_code=code,
            role_name=name,
            description=desc,
            is_system=is_system,
            role_level=level,
            created_by=uid,
            company_no=cno,
        )
        db.add(role)
        roles[code] = role
    db.flush()
    for code, (_n, _d, _s, parent, _lvl) in _BASELINE_ROLES.items():
        if parent:
            roles[code].parent_role_no = roles[parent].role_no

    for role_code, entries in _role_grants(perms).items():
        for perm_code, actions, effect in entries:
            if perm_code in perms:
                db.add(
                    SecRolePermission(
                        role_no=roles[role_code].role_no,
                        perm_no=perms[perm_code].perm_no,
                        actions=actions,
                        effect=effect,
                        created_by=uid,
                        company_no=cno,
                    )
                )

    for code, name, pa, aa, pb, ab, severity, enforcement in _SOD_RULES:
        if pa in perms and pb in perms:
            db.add(
                SecSodRule(
                    rule_code=code,
                    rule_name=name,
                    perm_a_no=perms[pa].perm_no,
                    action_a=aa,
                    perm_b_no=perms[pb].perm_no,
                    action_b=ab,
                    severity=severity,
                    enforcement=enforcement,
                    created_by=uid,
                    company_no=cno,
                )
            )

    admins = db.query(User).filter(User.company_no == cno, User.role == LEGACY_SUPERUSER_TAG).all()
    for admin in admins:
        db.add(
            SecUserRole(
                user_no=admin.user_no,
                role_no=roles[SUPER_ADMIN_ROLE].role_no,
                granted_via="DIRECT",
                remarks="Bootstrap administrator",
                created_by=uid,
                company_no=cno,
            )
        )

    record_audit(
        db,
        actor=actor,
        company_no=cno,
        action="BASELINE_PROVISIONED",
        resource="uac.security-policy",
        after={"roles": len(roles), "sod_rules": len(_SOD_RULES), "permissions": len(perms)},
    )
    logger.info("Enterprise UAC baseline provisioned for company %s", cno)


def ensure_company_baseline(db: Session, actor: User) -> None:
    """Provision RBAC + ABAC baseline once per tenant; keeps catalog & policies in sync."""
    cno = actor.company_no
    if cno in _ready_companies:
        return
    has_roles = db.query(SecRole.role_no).filter(SecRole.company_no == cno).first()
    if has_roles:
        sync_permission_catalog(db, cno, actor.user_no)
        _ensure_default_policies(db, cno, actor.user_no)
        _ensure_identity_records(db, cno, actor.user_no)
    else:
        _seed_company(db, actor)
    db.commit()
    _ready_companies.add(cno)
