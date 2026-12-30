"""Offline-First PWA POS Sync HTTP routes."""

from __future__ import annotations

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.models.auth import User
from app.modules.pos import schemas, service
from app.modules.user_access_control.services.authorization import require_permission

router = APIRouter(prefix="/pos", tags=["Offline-First POS Sync"])


@router.post("/sync")
def sync_pos_batch(
    payload: schemas.PosBatchSyncRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_permission("sl.point-of-sales", "ADD")),
):
    return service.sync_pos_batch(db, payload, current_user)


@router.get("/receipts")
def list_pos_receipts(
    db: Session = Depends(get_db),
    current_user: User = Depends(require_permission("sl.point-of-sales", "VIEW")),
):
    return service.list_pos_receipts(db, current_user.company_no)
