"""Access governance workflows: SoD scanning, JIT elevation, delegation & reviews."""

from __future__ import annotations

import secrets
from datetime import timedelta
from typing import Any

from fastapi import HTTPException, status
from sqlalchemy.orm import Session

from app.models.auth import User
from app.models.user_access_control import (
    SecAccessApproval,
    SecAccessRequest,
    SecPermission,
    SecRole,
    SecSodRule,
    SecSodViolation,
    SecUserPermission,
    SecUserRole,
)
from app.modules.user_access_control.constants import SUPER_ADMIN_ROLE
from app.modules.user_access_control.schemas import (
    AccessRequestIn,
    DecisionIn,
    KpiCard,
    ListResponse,
    ViolationReviewIn,
)
from app.modules.user_access_control.services.audit import record_audit
from app.modules.user_access_control.services.authorization import (
    active_role_nos,
    collect_grants,
    invalidate_access_cache,
)
from app.modules.user_access_control.services.common import (
    company_users,
    get_or_404,
    iso,
    stamp,
    utcnow,
)
from app.modules.user_access_control.services.monitoring import record_security_event


# ============================================================ SoD Engine ====


def evaluate_sod_for_roles(db: Session, company_no: int, role_nos: list[int]) -> list[dict[str, Any]]:
    """Return every active SoD rule violated by the combined grants of ``role_nos``."""
    grants = collect_grants(db, role_nos)
    if not grants:
        return []
    rules = db.query(SecSodRule).filter(SecSodRule.company_no == company_no, SecSodRule.is_active == 1).all()
    hits: list[dict[str, Any]] = []
    for r in rules:
        has_a = r.action_a in grants.get(r.perm_a_no, set())
        has_b = r.action_b in grants.get(r.perm_b_no, set())
        if has_a and has_b:
            hits.append(
                {
                    "sod_rule_no": r.sod_rule_no,
                    "rule_code": r.rule_code,
                    "rule_name": r.rule_name,
                    "severity": r.severity,
                    "enforcement": r.enforcement,
                }
            )
    return hits


def sync_user_violations(db: Session, company_no: int, user_no: int) -> int:
    """Recompute open SoD violations for a single user. Returns active conflict count."""
    role_nos = active_role_nos(db, company_no, user_no)
    hits = {h["sod_rule_no"]: h for h in evaluate_sod_for_roles(db, company_no, role_nos)}
    existing = {
        v.sod_rule_no: v
        for v in db.query(SecSodViolation)
        .filter(SecSodViolation.company_no == company_no, SecSodViolation.user_no == user_no)
        .all()
    }
    for rule_no in hits:
        row = existing.get(rule_no)
        if row is None:
            db.add(SecSodViolation(user_no=user_no, sod_rule_no=rule_no, status="OPEN", company_no=company_no))
        elif row.status == "REMEDIATED":
            row.status = "OPEN"
    for rule_no, row in existing.items():
        if rule_no not in hits and row.status == "OPEN":
            row.status = "REMEDIATED"
            row.reviewed_at = utcnow()
    return len(hits)


def rescan_role_holders(db: Session, company_no: int, role_no: int) -> int:
    user_nos = [
        r[0]
        for r in db.query(SecUserRole.user_no)
        .filter(SecUserRole.company_no == company_no, SecUserRole.role_no == role_no, SecUserRole.is_active == 1)
        .distinct()
        .all()
    ]
    return sum(sync_user_violations(db, company_no, uno) for uno in user_nos)


def list_sod_violations(db: Session, actor: User) -> ListResponse:
    cno = actor.company_no
    users = company_users(db, cno)
    rules = {r.sod_rule_no: r for r in db.query(SecSodRule).filter(SecSodRule.company_no == cno).all()}
    perms = {p.perm_no: p.resource_name for p in db.query(SecPermission).filter(SecPermission.company_no == cno).all()}
    rows = (
        db.query(SecSodViolation)
        .filter(SecSodViolation.company_no == cno)
        .order_by(SecSodViolation.status == "OPEN", SecSodViolation.violation_no.desc())
        .all()
    )
    items = []
    for v in rows:
        u = users.get(v.user_no)
        r = rules.get(v.sod_rule_no)
        reviewer = users.get(v.reviewed_by) if v.reviewed_by else None
        items.append(
            {
                "id": v.violation_no,
                "user_no": v.user_no,
                "user_name": u.full_name if u else f"User #{v.user_no}",
                "user_email": u.email if u else "",
                "rule_code": r.rule_code if r else f"#{v.sod_rule_no}",
                "rule_name": r.rule_name if r else "Rule removed",
                "duties": f"{perms.get(r.perm_a_no, '')} ({r.action_a}) ↔ {perms.get(r.perm_b_no, '')} ({r.action_b})" if r else "",
                "severity": r.severity if r else "HIGH",
                "status": v.status,
                "mitigation": v.mitigation,
                "accepted_until": iso(v.accepted_until),
                "reviewed_by_name": reviewer.full_name if reviewer else None,
                "reviewed_at": iso(v.reviewed_at),
            }
        )
    return ListResponse(
        items=items,
        kpis=[
            KpiCard(label="Open Conflicts", value=str(sum(1 for i in items if i["status"] == "OPEN")), sub="Unreviewed SoD alerts", tone="rose"),
            KpiCard(label="Risk Accepted", value=str(sum(1 for i in items if i["status"] == "ACCEPTED")), sub="Mitigating control documented", tone="amber"),
            KpiCard(label="Remediated", value=str(sum(1 for i in items if i["status"] == "REMEDIATED")), sub="Conflict resolved", tone="emerald"),
        ],
    )


def review_sod_violation(db: Session, actor: User, violation_no: int, payload: ViolationReviewIn, ip: str | None) -> dict:
    row = get_or_404(db, SecSodViolation, violation_no, actor.company_no, "SoD violation")
    before = {"status": row.status, "mitigation": row.mitigation}
    row.status = payload.status
    row.mitigation = payload.mitigation
    row.accepted_until = payload.accepted_until
    row.reviewed_by = actor.user_no
    row.reviewed_at = utcnow()
    stamp(row, actor, created=False)
    record_audit(
        db,
        actor=actor,
        company_no=actor.company_no,
        action=f"SOD_VIOLATION_{payload.status}",
        resource="uac.sod-violation-review",
        record_id=violation_no,
        ip_address=ip,
        before=before,
        after=payload.model_dump(mode="json"),
    )
    db.commit()
    return {"id": violation_no, "status": row.status}


# =============================================== JIT Access Requests ========


def list_access_requests(db: Session, actor: User, *, pending_only: bool = False) -> ListResponse:
    cno = actor.company_no
    now = utcnow()
    # Auto-expire elapsed approved access requests and revoke their granted roles/permissions.
    expired_reqs = (
        db.query(SecAccessRequest)
        .filter(
            SecAccessRequest.company_no == cno,
            SecAccessRequest.status == "APPROVED",
            SecAccessRequest.expires_at.isnot(None),
            SecAccessRequest.expires_at <= now,
        )
        .all()
    )
    if expired_reqs:
        for r in expired_reqs:
            r.status = "EXPIRED"
            if r.role_no:
                db.query(SecUserRole).filter(
                    SecUserRole.company_no == cno,
                    SecUserRole.user_no == r.user_no,
                    SecUserRole.role_no == r.role_no,
                    SecUserRole.granted_via == "JIT",
                    SecUserRole.is_active == 1,
                ).update({"is_active": 0, "revoked_at": now})
            if r.perm_no:
                db.query(SecUserPermission).filter(
                    SecUserPermission.company_no == cno,
                    SecUserPermission.user_no == r.user_no,
                    SecUserPermission.perm_no == r.perm_no,
                    SecUserPermission.effect == "ALLOW",
                    SecUserPermission.valid_until <= now,
                ).update({"is_active": 0})
            invalidate_access_cache(cno, r.user_no)
        db.commit()

    users = company_users(db, cno)
    roles = {r.role_no: r for r in db.query(SecRole).filter(SecRole.company_no == cno).all()}
    perms = {p.perm_no: p for p in db.query(SecPermission).filter(SecPermission.company_no == cno).all()}
    q = db.query(SecAccessRequest).filter(SecAccessRequest.company_no == cno)
    if pending_only:
        q = q.filter(SecAccessRequest.status == "PENDING")
    rows = q.order_by(SecAccessRequest.request_no.desc()).all()
    items = []
    for r in rows:
        u = users.get(r.user_no)
        decider = users.get(r.decided_by) if r.decided_by else None
        role = roles.get(r.role_no) if r.role_no else None
        perm = perms.get(r.perm_no) if r.perm_no else None
        target_label = (
            role.role_name
            if role
            else (f"{perm.resource_name} ({', '.join(r.requested_actions or [])})" if perm else "—")
        )
        items.append(
            {
                "id": r.request_no,
                "request_code": r.request_code,
                "request_type": r.request_type or "TEMPORARY_ROLE",
                "user_no": r.user_no,
                "user_name": u.full_name if u else f"User #{r.user_no}",
                "role_no": r.role_no,
                "role_name": target_label,
                "perm_no": r.perm_no,
                "requested_actions": list(r.requested_actions or []),
                "current_level": r.current_level,
                "required_levels": r.required_levels,
                "approval_progress": f"L{r.current_level}/{r.required_levels}",
                "duration_hours": r.duration_hours,
                "justification": r.justification,
                "status": r.status,
                "decided_by_name": decider.full_name if decider else None,
                "decision_note": r.decision_note,
                "expires_at": iso(r.expires_at),
                "created_at": iso(r.created_at),
            }
        )
    return ListResponse(
        items=items,
        kpis=[
            KpiCard(label="Pending Approval", value=str(sum(1 for i in items if i["status"] == "PENDING")), sub="Awaiting review", tone="amber"),
            KpiCard(label="Active Grants", value=str(sum(1 for i in items if i["status"] == "APPROVED")), sub="Time-boxed elevations", tone="emerald"),
            KpiCard(label="Total Requests", value=str(len(items)), sub="Audited elevation history", tone="indigo"),
        ],
    )


def create_access_request(db: Session, actor: User, payload: AccessRequestIn, ip: str | None) -> dict:
    cno = actor.company_no
    target_user = payload.user_no or actor.user_no
    get_or_404(db, User, target_user, cno, "User")
    role_code = None
    perm_code = None
    if payload.role_no:
        role = get_or_404(db, SecRole, payload.role_no, cno, "Role")
        if role.role_code == SUPER_ADMIN_ROLE:
            raise HTTPException(status_code=400, detail="Super Administrator cannot be requested via self-service.")
        role_code = role.role_code
    if payload.perm_no:
        perm = get_or_404(db, SecPermission, payload.perm_no, cno, "Permission")
        perm_code = perm.perm_code

    req = SecAccessRequest(
        request_code=f"REQ-{secrets.token_hex(3).upper()}",
        user_no=target_user,
        request_type=payload.request_type,
        role_no=payload.role_no,
        perm_no=payload.perm_no,
        requested_actions=sorted(set(payload.requested_actions or [])),
        org_no=payload.org_no or cno,
        branch_code=payload.branch_code,
        current_level=1,
        required_levels=payload.required_levels,
        duration_hours=payload.duration_hours,
        justification=payload.justification.strip(),
        status="PENDING",
        created_by=actor.user_no,
        company_no=cno,
    )
    db.add(req)
    db.flush()
    record_audit(
        db,
        actor=actor,
        company_no=cno,
        action="ACCESS_REQUEST_CREATED",
        resource="uac.access-request",
        record_id=req.request_code,
        ip_address=ip,
        after={
            "user_no": target_user,
            "request_type": payload.request_type,
            "role_code": role_code,
            "perm_code": perm_code,
            "duration_hours": payload.duration_hours,
            "required_levels": payload.required_levels,
        },
    )
    db.commit()
    return {"id": req.request_no, "request_code": req.request_code}


def decide_access_request(db: Session, actor: User, request_no: int, payload: DecisionIn, ip: str | None) -> dict:
    cno = actor.company_no
    req = get_or_404(db, SecAccessRequest, request_no, cno, "Access request")
    now = utcnow()

    if payload.decision == "APPROVE":
        if req.status != "PENDING":
            raise HTTPException(status_code=400, detail="Only pending requests can be approved.")
        if req.user_no == actor.user_no:
            record_security_event(
                db,
                company_no=cno,
                event_type="PRIVILEGE_ESCALATION_ATTEMPT",
                severity="HIGH",
                summary=f"User {actor.email} attempted to self-approve access request {req.request_code}.",
                user=actor,
                ip_address=ip,
                details={"request_code": req.request_code},
                commit=True,
            )
            raise HTTPException(status_code=403, detail="Four-eyes control: you cannot approve your own access request.")

        # Record level approval in sec_access_approval
        db.add(
            SecAccessApproval(
                request_no=req.request_no,
                level_no=req.current_level,
                approver_user_no=actor.user_no,
                decision="APPROVED",
                comment=payload.note,
                decided_at=now,
                created_by=actor.user_no,
                company_no=cno,
            )
        )

        if req.current_level < req.required_levels:
            req.current_level += 1
            req.decided_by = actor.user_no
            req.decided_at = now
            req.decision_note = f"Level {req.current_level - 1} approved. {payload.note or ''}".strip()
            stamp(req, actor, created=False)
            record_audit(
                db,
                actor=actor,
                company_no=cno,
                action="ACCESS_REQUEST_LEVEL_APPROVED",
                resource="uac.pending-approvals",
                record_id=req.request_code,
                ip_address=ip,
                after={"next_level": req.current_level, "required_levels": req.required_levels},
            )
            db.commit()
            return {"id": req.request_no, "status": "PENDING", "current_level": req.current_level}

        # Final approval -> grant role or permission with automatic expiration
        expires_at = now + timedelta(hours=req.duration_hours)
        req.status = "APPROVED"
        req.expires_at = expires_at
        if req.role_no:
            via = "DIRECT" if req.request_type == "ROLE" else "JIT"
            existing = (
                db.query(SecUserRole)
                .filter(
                    SecUserRole.company_no == cno,
                    SecUserRole.user_no == req.user_no,
                    SecUserRole.role_no == req.role_no,
                    SecUserRole.granted_via == via,
                )
                .first()
            )
            if existing:
                existing.is_active = 1
                existing.valid_from = now
                existing.valid_until = None if req.request_type == "ROLE" else expires_at
                existing.remarks = f"Request {req.request_code}"
            else:
                db.add(
                    SecUserRole(
                        user_no=req.user_no,
                        role_no=req.role_no,
                        granted_via=via,
                        valid_from=now,
                        valid_until=None if req.request_type == "ROLE" else expires_at,
                        org_no=req.org_no,
                        branch_code=req.branch_code,
                        remarks=f"Request {req.request_code}",
                        created_by=actor.user_no,
                        company_no=cno,
                    )
                )
        if req.perm_no:
            existing_ov = (
                db.query(SecUserPermission)
                .filter(
                    SecUserPermission.company_no == cno,
                    SecUserPermission.user_no == req.user_no,
                    SecUserPermission.perm_no == req.perm_no,
                    SecUserPermission.effect == "ALLOW",
                )
                .first()
            )
            acts = list(req.requested_actions or ["VIEW"])
            if existing_ov:
                existing_ov.actions = sorted(set(existing_ov.actions or []) | set(acts))
                existing_ov.valid_from = now
                existing_ov.valid_until = expires_at
                existing_ov.is_active = 1
                existing_ov.reason = f"Approved {req.request_code}"
            else:
                db.add(
                    SecUserPermission(
                        user_no=req.user_no,
                        perm_no=req.perm_no,
                        actions=acts,
                        effect="ALLOW",
                        valid_from=now,
                        valid_until=expires_at,
                        reason=f"Approved {req.request_code}",
                        created_by=actor.user_no,
                        company_no=cno,
                    )
                )
        db.flush()
        sync_user_violations(db, cno, req.user_no)
        invalidate_access_cache(cno, req.user_no)
    elif payload.decision == "REJECT":
        if req.status != "PENDING":
            raise HTTPException(status_code=400, detail="Only pending requests can be rejected.")
        req.status = "REJECTED"
        db.add(
            SecAccessApproval(
                request_no=req.request_no,
                level_no=req.current_level,
                approver_user_no=actor.user_no,
                decision="REJECTED",
                comment=payload.note,
                decided_at=now,
                created_by=actor.user_no,
                company_no=cno,
            )
        )
    elif payload.decision == "REVOKE":
        if req.status != "APPROVED":
            raise HTTPException(status_code=400, detail="Only active approved grants can be revoked.")
        req.status = "REVOKED"
        if req.role_no:
            db.query(SecUserRole).filter(
                SecUserRole.company_no == cno,
                SecUserRole.user_no == req.user_no,
                SecUserRole.role_no == req.role_no,
                SecUserRole.granted_via == "JIT",
            ).update({"is_active": 0, "valid_until": now, "revoked_at": now, "revoked_by": actor.user_no})
        if req.perm_no:
            db.query(SecUserPermission).filter(
                SecUserPermission.company_no == cno,
                SecUserPermission.user_no == req.user_no,
                SecUserPermission.perm_no == req.perm_no,
                SecUserPermission.effect == "ALLOW",
            ).update({"is_active": 0, "valid_until": now})
        db.add(
            SecAccessApproval(
                request_no=req.request_no,
                level_no=req.current_level,
                approver_user_no=actor.user_no,
                decision="REVOKED",
                comment=payload.note,
                decided_at=now,
                created_by=actor.user_no,
                company_no=cno,
            )
        )
        invalidate_access_cache(cno, req.user_no)

    req.decided_by = actor.user_no
    req.decided_at = now
    req.decision_note = payload.note
    stamp(req, actor, created=False)
    record_audit(
        db,
        actor=actor,
        company_no=cno,
        action=f"ACCESS_REQUEST_{payload.decision}",
        resource="uac.pending-approvals",
        record_id=req.request_code,
        ip_address=ip,
        after={"status": req.status, "note": payload.note, "expires_at": iso(req.expires_at)},
    )
    db.commit()
    return {"id": req.request_no, "status": req.status}


def list_approval_history(db: Session, actor: User) -> ListResponse:
    cno = actor.company_no
    users = company_users(db, cno)
    reqs = {r.request_no: r for r in db.query(SecAccessRequest).filter(SecAccessRequest.company_no == cno).all()}
    roles = {r.role_no: r.role_name for r in db.query(SecRole).filter(SecRole.company_no == cno).all()}
    rows = (
        db.query(SecAccessApproval)
        .filter(SecAccessApproval.company_no == cno)
        .order_by(SecAccessApproval.approval_no.desc())
        .limit(200)
        .all()
    )
    items = []
    for a in rows:
        req = reqs.get(a.request_no)
        approver = users.get(a.approver_user_no)
        requester = users.get(req.user_no) if req else None
        items.append(
            {
                "id": a.approval_no,
                "request_code": req.request_code if req else f"#{a.request_no}",
                "request_type": req.request_type if req else "ROLE",
                "requester_name": requester.full_name if requester else "—",
                "target": roles.get(req.role_no, "Permission") if (req and req.role_no) else "Permission",
                "level_no": f"L{a.level_no}",
                "approver_name": approver.full_name if approver else f"User #{a.approver_user_no}",
                "decision": a.decision,
                "comment": a.comment or "—",
                "decided_at": iso(a.decided_at),
            }
        )
    return ListResponse(
        items=items,
        kpis=[
            KpiCard(label="Total Decisions", value=str(len(items)), sub="Complete approval trail", tone="indigo"),
            KpiCard(label="Approved", value=str(sum(1 for i in items if i["decision"] == "APPROVED")), sub="Multi-level sign-offs", tone="emerald"),
            KpiCard(label="Rejected / Revoked", value=str(sum(1 for i in items if i["decision"] in ("REJECTED", "REVOKED"))), sub="Denied or pulled back", tone="rose"),
        ],
    )
