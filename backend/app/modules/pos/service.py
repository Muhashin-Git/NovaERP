"""Offline-First PWA POS business logic for idempotent receipt & shift synchronization."""

from __future__ import annotations

import json
from typing import Any

from sqlalchemy import func
from sqlalchemy.orm import Session

from app.core.utils import parse_iso_datetime, safe_json_loads, utcnow
from app.models.auth import User
from app.models.pos import PosReceiptRecord, PosShift
from app.modules.integrations.service import dispatch_webhook_event
from app.modules.pos.schemas import PosBatchSyncRequest, PosReceiptSyncItem


def sync_pos_batch(
    db: Session,
    payload: PosBatchSyncRequest,
    current_user: User,
) -> dict[str, Any]:
    """Idempotently persists offline-queued or live POS receipts and shifts."""
    cid = int(current_user.company_no)
    now = utcnow()

    synced_receipt_ids: list[str] = []
    updated_receipt_ids: list[str] = []
    synced_shift_ids: list[str] = []

    for sh in payload.shifts:
        existing_sh = (
            db.query(PosShift)
            .filter(PosShift.company_no == cid, PosShift.client_shift_id == sh.shiftId)
            .first()
        )
        if existing_sh:
            existing_sh.status = sh.status
            existing_sh.closing_counted = sh.closingCounted
            existing_sh.closed_at = parse_iso_datetime(sh.closedAt) if sh.closedAt else None
            existing_sh.events_json = json.dumps(sh.events)
            existing_sh.updated_by = current_user.user_no
        else:
            db.add(
                PosShift(
                    client_shift_id=sh.shiftId,
                    terminal_id=sh.terminalId,
                    branch_name=sh.branchName,
                    cashier_name=sh.cashierName,
                    opening_float=sh.openingFloat,
                    closing_counted=sh.closingCounted,
                    status=sh.status,
                    opened_at=parse_iso_datetime(sh.openedAt),
                    closed_at=parse_iso_datetime(sh.closedAt) if sh.closedAt else None,
                    events_json=json.dumps(sh.events),
                    company_no=cid,
                    created_by=current_user.user_no,
                )
            )
        synced_shift_ids.append(sh.shiftId)

    newly_created_receipts: list[PosReceiptSyncItem] = []
    for rec in payload.receipts:
        existing = (
            db.query(PosReceiptRecord)
            .filter(
                PosReceiptRecord.company_no == cid,
                PosReceiptRecord.client_receipt_id == rec.id,
            )
            .first()
        )
        if existing:
            existing.status = rec.status
            existing.refunds_json = json.dumps(rec.refunds)
            existing.synced_at = now
            existing.updated_by = current_user.user_no
            updated_receipt_ids.append(rec.id)
        else:
            db.add(
                PosReceiptRecord(
                    client_receipt_id=rec.id,
                    receipt_number=rec.receiptNumber,
                    client_shift_id=rec.shiftId,
                    branch_id=rec.branchId,
                    branch_name=rec.branchName,
                    cashier_name=rec.cashierName,
                    customer_name=rec.customerName,
                    channel=rec.channel,
                    subtotal=rec.subtotal,
                    discount_total=rec.discountTotal,
                    tax_total=rec.taxTotal,
                    delivery_fee=rec.deliveryFee,
                    grand_total=rec.grandTotal,
                    paid_total=rec.paidTotal,
                    change_due=rec.changeDue,
                    status=rec.status,
                    synced_from_offline=1 if rec.syncedFromOffline else 0,
                    items_json=json.dumps(rec.items),
                    tenders_json=json.dumps(rec.tenders),
                    refunds_json=json.dumps(rec.refunds),
                    fulfillment_json=json.dumps(rec.fulfillment) if rec.fulfillment else None,
                    issued_at=parse_iso_datetime(rec.issuedAt),
                    synced_at=now,
                    company_no=cid,
                    created_by=current_user.user_no,
                )
            )
            synced_receipt_ids.append(rec.id)
            newly_created_receipts.append(rec)

    db.commit()

    if newly_created_receipts:
        dispatch_webhook_event(
            db,
            company_no=cid,
            event_type="pos.sale.completed",
            payload={
                "synced_count": len(newly_created_receipts),
                "total_amount": round(sum(r.grandTotal for r in newly_created_receipts), 2),
                "receipt_numbers": [r.receiptNumber for r in newly_created_receipts[:10]],
                "from_offline_queue": any(r.syncedFromOffline for r in newly_created_receipts),
            },
            actor_user_no=current_user.user_no,
        )

    return {
        "status": "ok",
        "synced_at": now.isoformat() + "Z",
        "synced_receipt_ids": synced_receipt_ids,
        "updated_receipt_ids": updated_receipt_ids,
        "synced_shift_ids": synced_shift_ids,
    }


def list_pos_receipts(db: Session, company_no: int) -> dict[str, Any]:
    cid = int(company_no)
    rows = (
        db.query(PosReceiptRecord)
        .filter(PosReceiptRecord.company_no == cid, PosReceiptRecord.is_active == 1)
        .order_by(PosReceiptRecord.pos_receipt_no.desc())
        .limit(100)
        .all()
    )
    total_revenue = (
        db.query(func.coalesce(func.sum(PosReceiptRecord.grand_total), 0))
        .filter(PosReceiptRecord.company_no == cid, PosReceiptRecord.is_active == 1)
        .scalar()
        or 0
    )
    offline_synced = (
        db.query(func.count(PosReceiptRecord.pos_receipt_no))
        .filter(
            PosReceiptRecord.company_no == cid,
            PosReceiptRecord.is_active == 1,
            PosReceiptRecord.synced_from_offline == 1,
        )
        .scalar()
        or 0
    )
    return {
        "summary": {
            "total_receipts": len(rows),
            "total_revenue": round(float(total_revenue), 2),
            "offline_synced_count": int(offline_synced),
        },
        "receipts": [
            {
                "pos_receipt_no": r.pos_receipt_no,
                "client_receipt_id": r.client_receipt_id,
                "receipt_number": r.receipt_number,
                "branch_name": r.branch_name,
                "cashier_name": r.cashier_name,
                "customer_name": r.customer_name,
                "channel": r.channel,
                "grand_total": float(r.grand_total or 0),
                "paid_total": float(r.paid_total or 0),
                "status": r.status,
                "synced_from_offline": bool(r.synced_from_offline),
                "items": safe_json_loads(r.items_json, []),
                "tenders": safe_json_loads(r.tenders_json, []),
                "issued_at": r.issued_at,
                "synced_at": r.synced_at,
            }
            for r in rows
        ],
    }
