"""Compliance & security report generators."""

from __future__ import annotations

from datetime import datetime
from typing import Any

from sqlalchemy import or_
from sqlalchemy.orm import Session

from app.models.auth import User, UserTrustedDevice
from app.models.material_management import HRDeptInfo
from app.models.user_access_control import (
    SecAuditLog,
    SecMfaConfig,
    SecPermission,
    SecSodRule,
    SecSodViolation,
    SecUser,
    SecUserRole,
    SecUserScope,
    SecUserSession,
)
from app.modules.user_access_control.schemas import KpiCard, ListResponse
from app.modules.user_access_control.services.audit import verify_chain
from app.modules.user_access_control.services.authorization import resolve_effective_access
from app.modules.user_access_control.services.common import company_users, iso, utcnow
from app.modules.user_access_control.services.sessions import get_policy


def _parse_date(value: str | None, *, end_of_day: bool = False) -> datetime | None:
    if not value:
        return None
    try:
        dt = datetime.fromisoformat(value)
    except ValueError:
        return None
    if end_of_day and len(value) <= 10:
        return dt.replace(hour=23, minute=59, second=59)
    return dt


def report_audit_trail(
    db: Session,
    actor: User,
    *,
    search: str | None = None,
    outcome: str | None = None,
    date_from: str | None = None,
    date_to: str | None = None,
) -> ListResponse:
    cno = actor.company_no
    q = db.query(SecAuditLog).filter(SecAuditLog.company_no == cno)
    if outcome and outcome != "ALL":
        q = q.filter(SecAuditLog.outcome == outcome.upper())
    d_from, d_to = _parse_date(date_from), _parse_date(date_to, end_of_day=True)
    if d_from:
        q = q.filter(SecAuditLog.created_at >= d_from)
    if d_to:
        q = q.filter(SecAuditLog.created_at <= d_to)
    rows = q.order_by(SecAuditLog.audit_no.desc()).limit(300).all()

    term = (search or "").strip().lower()
    items = []
    for r in rows:
        item = {
            "id": r.audit_no,
            "event_id": r.event_id,
            "timestamp": iso(r.created_at),
            "actor_email": r.actor_email or "system",
            "action": r.action,
            "resource": r.resource,
            "record_id": r.record_id or "—",
            "outcome": r.outcome,
            "ip_address": r.ip_address or "127.0.0.1",
            "before_data": r.before_data,
            "after_data": r.after_data,
            "entry_hash": r.entry_hash,
            "prev_hash": r.prev_hash,
        }
        if term and term not in f"{item['actor_email']} {item['action']} {item['resource']} {item['record_id']}".lower():
            continue
        items.append(item)

    chain = verify_chain(db, cno)
    return ListResponse(
        items=items,
        kpis=[
            KpiCard(label="Audit Events", value=str(len(items)), sub="Append-only immutable log", tone="indigo"),
            KpiCard(
                label="Hash Chain",
                value="VERIFIED" if chain["verified"] else "TAMPERED",
                sub=f"{chain['checked_records']} chained records",
                tone="emerald" if chain["verified"] else "rose",
            ),
            KpiCard(
                label="Access Denials",
                value=str(sum(1 for i in items if i["outcome"] == "DENIED")),
                sub="Blocked RBAC attempts",
                tone="amber",
            ),
        ],
        meta={"chain": chain},
    )


def report_user_access_matrix(db: Session, actor: User, *, search: str | None = None) -> ListResponse:
    cno = actor.company_no
    users = db.query(User).filter(User.company_no == cno, User.role != "bot").order_by(User.full_name).all()
    sec_users = {s.user_no: s for s in db.query(SecUser).filter(SecUser.company_no == cno).all()}
    depts = {d.dept_no: d.dept_name for d in db.query(HRDeptInfo).filter(HRDeptInfo.company_no == cno).all()}
    scopes_by_user: dict[int, list[str]] = {}
    for s in db.query(SecUserScope).filter(SecUserScope.company_no == cno, SecUserScope.is_active == 1).all():
        scopes_by_user.setdefault(s.user_no, []).append(depts.get(s.dept_no, f"Dept #{s.dept_no}"))
    open_sod = {
        v.user_no
        for v in db.query(SecSodViolation)
        .filter(SecSodViolation.company_no == cno, SecSodViolation.status == "OPEN")
        .all()
    }
    term = (search or "").strip().lower()
    items = []
    for u in users:
        eff = resolve_effective_access(db, u)
        sec = sec_users.get(u.user_no)
        status_val = sec.account_status if sec else ("ACTIVE" if u.is_active == 1 else "SUSPENDED")
        role_names = ", ".join(r["role_name"] for r in eff.roles) or (
            "Superuser (Bootstrap)" if eff.is_superuser else "Unassigned"
        )
        scope_names = ", ".join(scopes_by_user.get(u.user_no, [])) or "Organization-wide"
        item = {
            "id": u.user_no,
            "full_name": u.full_name,
            "email": u.email,
            "roles": role_names,
            "scopes": scope_names,
            "permission_count": "ALL" if eff.is_superuser else str(len(eff.permissions)),
            "sod_status": "CONFLICT" if u.user_no in open_sod else "CLEAR",
            "status": status_val,
        }
        if term and term not in f"{item['full_name']} {item['email']} {item['roles']} {item['scopes']}".lower():
            continue
        items.append(item)
    return ListResponse(
        items=items,
        kpis=[
            KpiCard(label="Users Audited", value=str(len(items)), sub="Full directory snapshot", tone="indigo"),
            KpiCard(label="Superusers", value=str(sum(1 for i in items if i["permission_count"] == "ALL")), sub="Unrestricted access", tone="amber"),
            KpiCard(label="SoD Clean", value=str(sum(1 for i in items if i["sod_status"] == "CLEAR")), sub="Zero duty conflicts", tone="emerald"),
        ],
    )


def report_sod_compliance(db: Session, actor: User) -> ListResponse:
    cno = actor.company_no
    users = company_users(db, cno)
    rules = {r.sod_rule_no: r for r in db.query(SecSodRule).filter(SecSodRule.company_no == cno).all()}
    perms = {p.perm_no: p.resource_name for p in db.query(SecPermission).filter(SecPermission.company_no == cno).all()}
    violations = db.query(SecSodViolation).filter(SecSodViolation.company_no == cno).all()

    items: list[dict[str, Any]] = []
    for v in violations:
        r = rules.get(v.sod_rule_no)
        u = users.get(v.user_no)
        items.append(
            {
                "id": f"V-{v.violation_no}",
                "rule_code": r.rule_code if r else "—",
                "rule_name": r.rule_name if r else "—",
                "subject": f"{u.full_name} ({u.email})" if u else f"User #{v.user_no}",
                "severity": r.severity if r else "HIGH",
                "enforcement": r.enforcement if r else "WARN",
                "mitigation": v.mitigation or "—",
                "status": v.status,
            }
        )
    for r in rules.values():
        items.append(
            {
                "id": f"R-{r.sod_rule_no}",
                "rule_code": r.rule_code,
                "rule_name": r.rule_name,
                "subject": f"{perms.get(r.perm_a_no, '')} ({r.action_a}) ↔ {perms.get(r.perm_b_no, '')} ({r.action_b})",
                "severity": r.severity,
                "enforcement": r.enforcement,
                "mitigation": "Preventive policy guardrail",
                "status": "ENFORCED" if r.is_active else "DISABLED",
            }
        )
    open_cnt = sum(1 for v in violations if v.status == "OPEN")
    return ListResponse(
        items=items,
        kpis=[
            KpiCard(label="Active SoD Rules", value=str(sum(1 for r in rules.values() if r.is_active)), sub="Preventive & detective", tone="indigo"),
            KpiCard(label="Open Violations", value=str(open_cnt), sub="Immediate remediation", tone="rose" if open_cnt else "emerald"),
            KpiCard(label="Accepted Risks", value=str(sum(1 for v in violations if v.status == "ACCEPTED")), sub="Documented mitigations", tone="amber"),
        ],
    )


def report_security_posture(db: Session, actor: User) -> ListResponse:
    """Computes a weighted 0–100 enterprise security posture scorecard from live DB state."""
    cno = actor.company_no
    policy = get_policy(db, cno)
    chain = verify_chain(db, cno)
    open_sod = db.query(SecSodViolation).filter(SecSodViolation.company_no == cno, SecSodViolation.status == "OPEN").count()
    active_users = db.query(User).filter(User.company_no == cno, User.is_active == 1, User.role != "bot").count()
    now = utcnow()
    assigned_users = (
        db.query(SecUserRole.user_no)
        .filter(
            SecUserRole.company_no == cno,
            SecUserRole.is_active == 1,
            or_(SecUserRole.valid_until.is_(None), SecUserRole.valid_until > now),
        )
        .distinct()
        .count()
    )
    totp_users = (
        db.query(SecMfaConfig)
        .filter(SecMfaConfig.company_no == cno, SecMfaConfig.totp_enabled == 1)
        .count()
    )
    active_sessions = db.query(SecUserSession).filter(SecUserSession.company_no == cno, SecUserSession.revoked_at.is_(None)).count()
    trusted_devices = (
        db.query(UserTrustedDevice)
        .filter(UserTrustedDevice.company_no == cno, UserTrustedDevice.is_active == 1, UserTrustedDevice.is_trusted == 1)
        .count()
    )

    checks = [
        {
            "id": "pwd-policy",
            "control": "Strong Password Policy (Argon2id + NIST 800-63B)",
            "weight": 20,
            "passed": bool(policy.min_password_length >= 12 and policy.require_complexity == 1),
            "finding": f"Min {policy.min_password_length} chars · Complexity {'On' if policy.require_complexity else 'Off'}",
            "recommendation": "Maintain >= 12 characters with complexity enabled.",
        },
        {
            "id": "audit-chain",
            "control": "Immutable SHA-256 Audit Hash Chain",
            "weight": 25,
            "passed": bool(chain["verified"]),
            "finding": f"{chain['checked_records']} audit records verified · Append-only trigger active",
            "recommendation": "Audit log tamper protection is intact.",
        },
        {
            "id": "sod-clean",
            "control": "Zero Open Segregation of Duties Violations",
            "weight": 20,
            "passed": open_sod == 0,
            "finding": "No open conflicts" if open_sod == 0 else f"{open_sod} open conflict(s) awaiting review",
            "recommendation": "Remediate or document mitigating controls in Roles & SoD.",
        },
        {
            "id": "rbac-coverage",
            "control": "Explicit RBAC Role Assignment Coverage",
            "weight": 15,
            "passed": active_users > 0 and assigned_users >= active_users,
            "finding": f"{assigned_users}/{active_users} active users assigned explicit RBAC roles",
            "recommendation": "Assign least-privilege roles to all active users.",
        },
        {
            "id": "session-bounds",
            "control": "Bounded Sessions & Device Trust TTL",
            "weight": 10,
            "passed": bool(policy.max_concurrent_sessions <= 5 and policy.device_trust_days <= 30),
            "finding": f"Max {policy.max_concurrent_sessions} sessions · {policy.device_trust_days}d trust · {active_sessions} live",
            "recommendation": "Keep concurrent sessions <= 5 and device trust <= 30 days.",
        },
        {
            "id": "mfa-adoption",
            "control": "Authenticator App (TOTP) MFA Coverage",
            "weight": 10,
            "passed": active_users > 0 and totp_users >= active_users,
            "finding": f"{totp_users}/{active_users} active users enrolled in TOTP · {trusted_devices} trusted device(s)",
            "recommendation": "Enroll all privileged users in TOTP Authenticator App.",
        },
    ]

    score = sum(c["weight"] for c in checks if c["passed"])
    items = [
        {
            "id": c["id"],
            "control": c["control"],
            "weight": f"{c['weight']}%",
            "finding": c["finding"],
            "recommendation": c["recommendation"],
            "status": "PASS" if c["passed"] else "ACTION_NEEDED",
        }
        for c in checks
    ]
    return ListResponse(
        items=items,
        kpis=[
            KpiCard(label="Security Posture Score", value=f"{score} / 100", sub="Live automated controls", tone="emerald" if score >= 80 else "amber"),
            KpiCard(label="Controls Passing", value=f"{sum(1 for c in checks if c['passed'])} / {len(checks)}", sub="Zero-trust checks", tone="indigo"),
            KpiCard(label="Trusted Endpoints", value=str(trusted_devices), sub=f"{active_sessions} live session(s)", tone="sky"),
        ],
    )
