from fastapi import APIRouter, Depends
from sqlalchemy import func
from sqlalchemy.orm import Session

from app.api.deps import get_current_user
from app.core.database import get_db
from app.core.ws_manager import ws_manager
from app.models.ai_copilot import AiInvoiceMatch
from app.models.auth import AuthOtpCode, Company, User, UserTrustedDevice
from app.models.integrations import IntConnector, IntSyncTransaction
from app.models.material_management import HRDeptInfo, MMItemInfo
from app.models.pos import PosReceiptRecord
from app.models.procurement import PrPurchaseOrder, VpRfq, VpSupplier
from app.models.user_access_control import SecSecurityEvent

router = APIRouter(prefix="/dashboard", tags=["Dashboard"])


@router.get("/summary")
def get_dashboard_summary(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    company_no = int(current_user.company_no)

    company = (
        db.query(Company)
        .filter(Company.company_no == company_no, Company.is_active == 1)
        .first()
    )
    active_users = (
        db.query(func.count(User.user_no))
        .filter(User.is_active == 1, User.company_no == company_no, User.role != "bot")
        .scalar()
        or 0
    )
    online_users = int(ws_manager.get_company_stats(company_no).get("online_users", 0))

    trusted_devices_count = (
        db.query(func.count(UserTrustedDevice.device_no))
        .filter(
            UserTrustedDevice.user_id == current_user.user_no,
            UserTrustedDevice.is_active == 1,
            UserTrustedDevice.is_trusted == 1,
        )
        .scalar()
        or 0
    )
    verified_otps = (
        db.query(func.count(AuthOtpCode.otp_no))
        .filter(
            AuthOtpCode.user_id == current_user.user_no,
            AuthOtpCode.verified_at.isnot(None),
        )
        .scalar()
        or 0
    )
    open_security_alerts = (
        db.query(func.count(SecSecurityEvent.event_no))
        .filter(
            SecSecurityEvent.company_no == company_no,
            SecSecurityEvent.is_active == 1,
            SecSecurityEvent.status != "RESOLVED",
        )
        .scalar()
        or 0
    )

    # Enterprise operational metrics (live PostgreSQL aggregates)
    catalog_items = (
        db.query(func.count(MMItemInfo.item_no))
        .filter(MMItemInfo.company_no == company_no, MMItemInfo.is_active == 1)
        .scalar()
        or 0
    )
    stores_count = (
        db.query(func.count(HRDeptInfo.dept_no))
        .filter(HRDeptInfo.company_no == company_no, HRDeptInfo.is_active == 1)
        .scalar()
        or 0
    )
    pos_receipts_count = (
        db.query(func.count(PosReceiptRecord.pos_receipt_no))
        .filter(PosReceiptRecord.company_no == company_no, PosReceiptRecord.is_active == 1)
        .scalar()
        or 0
    )
    pos_revenue = float(
        db.query(func.coalesce(func.sum(PosReceiptRecord.grand_total), 0))
        .filter(PosReceiptRecord.company_no == company_no, PosReceiptRecord.is_active == 1)
        .scalar()
        or 0
    )
    approved_suppliers = (
        db.query(func.count(VpSupplier.supplier_no))
        .filter(VpSupplier.company_no == company_no, VpSupplier.is_active == 1)
        .scalar()
        or 0
    )
    open_rfqs = (
        db.query(func.count(VpRfq.rfq_no))
        .filter(VpRfq.company_no == company_no, VpRfq.is_active == 1, VpRfq.status == "OPEN")
        .scalar()
        or 0
    )
    active_pos = (
        db.query(func.count(PrPurchaseOrder.po_no))
        .filter(PrPurchaseOrder.company_no == company_no, PrPurchaseOrder.is_active == 1)
        .scalar()
        or 0
    )
    pending_invoice_matches = (
        db.query(func.count(AiInvoiceMatch.match_no))
        .filter(
            AiInvoiceMatch.company_no == company_no,
            AiInvoiceMatch.is_active == 1,
            AiInvoiceMatch.approval_status == "PENDING",
        )
        .scalar()
        or 0
    )
    total_connectors = (
        db.query(func.count(IntConnector.connector_no))
        .filter(IntConnector.company_no == company_no, IntConnector.is_active == 1)
        .scalar()
        or 0
    )
    connected_connectors = (
        db.query(func.count(IntConnector.connector_no))
        .filter(
            IntConnector.company_no == company_no,
            IntConnector.is_active == 1,
            IntConnector.is_connected == 1,
        )
        .scalar()
        or 0
    )
    synced_commerce_volume = float(
        db.query(func.coalesce(func.sum(IntSyncTransaction.amount), 0))
        .filter(IntSyncTransaction.company_no == company_no, IntSyncTransaction.is_active == 1)
        .scalar()
        or 0
    )

    recent_devices = (
        db.query(UserTrustedDevice)
        .filter(
            UserTrustedDevice.user_id == current_user.user_no,
            UserTrustedDevice.is_active == 1,
            UserTrustedDevice.is_trusted == 1,
        )
        .order_by(UserTrustedDevice.last_login_at.desc())
        .limit(5)
        .all()
    )

    recent_otp_events = (
        db.query(AuthOtpCode)
        .filter(AuthOtpCode.user_id == current_user.user_no)
        .order_by(AuthOtpCode.otp_no.desc())
        .limit(6)
        .all()
    )

    recent_pos_receipts = (
        db.query(PosReceiptRecord)
        .filter(PosReceiptRecord.company_no == company_no, PosReceiptRecord.is_active == 1)
        .order_by(PosReceiptRecord.pos_receipt_no.desc())
        .limit(5)
        .all()
    )

    recent_invoice_matches = (
        db.query(AiInvoiceMatch)
        .filter(AiInvoiceMatch.company_no == company_no, AiInvoiceMatch.is_active == 1)
        .order_by(AiInvoiceMatch.match_no.desc())
        .limit(5)
        .all()
    )

    recent_synced_transactions = (
        db.query(IntSyncTransaction)
        .filter(IntSyncTransaction.company_no == company_no, IntSyncTransaction.is_active == 1)
        .order_by(IntSyncTransaction.sync_txn_no.desc())
        .limit(6)
        .all()
    )

    return {
        "company_name": company.company_name if company else "NovaERP",
        "company_no": company_no,
        "kpis": {
            "active_users": int(active_users),
            "online_users": online_users,
            "trusted_devices": int(trusted_devices_count),
            "verified_otps": int(verified_otps),
            "open_security_alerts": int(open_security_alerts),
            "role": current_user.role,
        },
        "enterprise": {
            "catalog_items": int(catalog_items),
            "stores_count": int(stores_count),
            "pos_receipts_count": int(pos_receipts_count),
            "pos_revenue": round(pos_revenue, 2),
            "approved_suppliers": int(approved_suppliers),
            "open_rfqs": int(open_rfqs),
            "active_pos": int(active_pos),
            "pending_invoice_matches": int(pending_invoice_matches),
            "total_connectors": int(total_connectors),
            "connected_connectors": int(connected_connectors),
            "synced_commerce_volume": round(synced_commerce_volume, 2),
        },
        "recent_devices": [
            {
                "device_no": d.device_no,
                "device_name": d.device_name,
                "browser": d.browser,
                "os": d.os,
                "ip_address": d.ip_address,
                "last_login_at": d.last_login_at.isoformat() if d.last_login_at else None,
            }
            for d in recent_devices
        ],
        "recent_security_events": [
            {
                "otp_no": e.otp_no,
                "purpose": e.purpose,
                "device_name": e.device_name or "Unknown Device",
                "ip_address": e.ip_address or "127.0.0.1",
                "status": "VERIFIED" if e.verified_at else ("USED" if e.is_used == 1 else "PENDING"),
                "created_at": e.created_at.isoformat() if e.created_at else None,
            }
            for e in recent_otp_events
        ],
        "recent_pos_receipts": [
            {
                "pos_receipt_no": r.pos_receipt_no,
                "receipt_number": r.receipt_number,
                "customer_name": r.customer_name or "Walk-in",
                "branch_name": r.branch_name or "Main Terminal",
                "channel": r.channel or "IN_STORE",
                "grand_total": float(r.grand_total or 0),
                "status": r.status,
                "synced_from_offline": bool(r.synced_from_offline),
                "issued_at": r.issued_at.isoformat() if r.issued_at else None,
            }
            for r in recent_pos_receipts
        ],
        "recent_invoice_matches": [
            {
                "match_no": m.match_no,
                "invoice_number": m.invoice_number,
                "supplier_name": m.supplier_name or "Vendor",
                "extracted_total": float(m.extracted_total or 0),
                "variance_amount": float(m.variance_amount or 0),
                "currency_code": m.currency_code,
                "match_status": m.match_status,
                "approval_status": m.approval_status,
                "created_at": m.created_at.isoformat() if m.created_at else None,
            }
            for m in recent_invoice_matches
        ],
        "recent_synced_transactions": [
            {
                "sync_txn_no": t.sync_txn_no,
                "category": t.category,
                "provider": t.provider,
                "external_ref": t.external_ref,
                "customer_or_party": t.customer_or_party or t.provider,
                "channel_label": t.channel_label or t.provider,
                "amount": float(t.amount or 0),
                "currency_code": t.currency_code,
                "status": t.status,
                "created_at": t.created_at.isoformat() if t.created_at else None,
            }
            for t in recent_synced_transactions
        ],
    }
