"""Omnichannel Connectors & HMAC Webhook Engine HTTP routes."""

from __future__ import annotations

from fastapi import APIRouter, Depends, Query, status
from sqlalchemy.orm import Session

from app.api.deps import get_current_user
from app.core.database import get_db
from app.models.auth import User
from app.modules.integrations import schemas, service

router = APIRouter(prefix="/integrations", tags=["Omnichannel Connectors & Webhooks"])


@router.get("/overview")
def get_integrations_overview(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return service.get_overview(db, current_user)


@router.get("/transactions")
def list_synced_transactions(
    category: str | None = Query(default=None),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return service.list_transactions(db, current_user, category=category)


@router.put("/connectors/{connector_no}")
def update_connector(
    connector_no: int,
    payload: schemas.ConnectorUpdatePayload,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return service.update_connector(db, connector_no, payload, current_user)


@router.post("/connectors/{connector_no}/sync")
def trigger_connector_sync(
    connector_no: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return service.trigger_connector_sync(db, connector_no, current_user)


@router.post("/webhooks", status_code=status.HTTP_201_CREATED)
def create_webhook(
    payload: schemas.WebhookCreatePayload,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return service.create_webhook(db, payload, current_user)


@router.post("/webhooks/{webhook_no}/test")
def test_webhook(
    webhook_no: int,
    payload: schemas.WebhookTestPayload,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return service.test_webhook(db, webhook_no, payload, current_user)


@router.delete("/webhooks/{webhook_no}")
def delete_webhook(
    webhook_no: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return service.delete_webhook(db, webhook_no, current_user)
