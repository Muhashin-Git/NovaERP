"""Compliance & Audit Report REST routes."""

from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.models.auth import User
from app.modules.user_access_control.schemas import ListResponse
from app.modules.user_access_control.services import audit, reports
from app.modules.user_access_control.services.authorization import require_permission

router = APIRouter(prefix="/reports")


@router.get("/security-audit-trail", response_model=ListResponse)
def security_audit_trail(
    search: str | None = Query(default=None),
    outcome: str | None = Query(default=None),
    date_from: str | None = Query(default=None),
    date_to: str | None = Query(default=None),
    actor: User = Depends(require_permission("uac.report.audit-security", "VIEW")),
    db: Session = Depends(get_db),
):
    return reports.report_audit_trail(db, actor, search=search, outcome=outcome, date_from=date_from, date_to=date_to)


@router.get("/security-audit-trail/verify")
def verify_audit_trail_chain(
    actor: User = Depends(require_permission("uac.report.audit-security", "VIEW")),
    db: Session = Depends(get_db),
):
    return audit.verify_chain(db, actor.company_no)


@router.get("/user-access-matrix", response_model=ListResponse)
def user_access_matrix(
    search: str | None = Query(default=None),
    actor: User = Depends(require_permission("uac.report.compliance-reports", "VIEW")),
    db: Session = Depends(get_db),
):
    return reports.report_user_access_matrix(db, actor, search=search)


@router.get("/sod-compliance", response_model=ListResponse)
def sod_compliance(
    actor: User = Depends(require_permission("uac.report.compliance-reports", "VIEW")),
    db: Session = Depends(get_db),
):
    return reports.report_sod_compliance(db, actor)


@router.get("/security-posture", response_model=ListResponse)
def security_posture(
    actor: User = Depends(require_permission("uac.report.compliance-reports", "VIEW")),
    db: Session = Depends(get_db),
):
    return reports.report_security_posture(db, actor)
