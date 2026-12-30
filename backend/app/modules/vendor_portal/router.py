"""Self-Service Vendor Portal HTTP routes."""

from __future__ import annotations

from fastapi import APIRouter, Depends, status
from sqlalchemy.orm import Session

from app.api.deps import get_current_user
from app.core.database import get_db
from app.models.auth import User
from app.modules.vendor_portal import schemas, service

router = APIRouter(prefix="/vendor-portal", tags=["Self-Service Vendor Portal"])


@router.get("/overview")
def get_vendor_portal_overview(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return service.get_overview(db, current_user)


@router.post("/suppliers", status_code=status.HTTP_201_CREATED)
def create_supplier(
    payload: schemas.SupplierCreatePayload,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return service.create_supplier(db, payload, current_user)


@router.post("/rfqs", status_code=status.HTTP_201_CREATED)
def create_rfq(
    payload: schemas.RfqCreatePayload,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return service.create_rfq(db, payload, current_user)


@router.post("/rfqs/{rfq_no}/bids", status_code=status.HTTP_201_CREATED)
def submit_vendor_bid(
    rfq_no: int,
    payload: schemas.VendorBidCreatePayload,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return service.submit_vendor_bid(db, rfq_no, payload, current_user)


@router.post("/rfqs/{rfq_no}/award/{bid_no}")
def award_rfq_bid(
    rfq_no: int,
    bid_no: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return service.award_rfq_bid(db, rfq_no, bid_no, current_user)


@router.post("/submit-invoice", status_code=status.HTTP_201_CREATED)
def vendor_submit_invoice(
    payload: schemas.VendorPortalInvoiceSubmit,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return service.vendor_submit_invoice(db, payload, current_user)
