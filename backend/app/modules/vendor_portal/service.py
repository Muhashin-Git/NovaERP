"""Self-Service Vendor Portal business logic:
- Approved Supplier Directory & Portal Access Codes
- Live RFQ Publishing & Competitive Vendor Bid Submission with AI Scoring
- 1-Click Bid Award -> Automatic Purchase Order & GRN Provisioning
- Direct Vendor Invoice Submission -> Triggers AI OCR 3-Way Matching
"""

from __future__ import annotations

import json
from datetime import timedelta
from typing import Any

from fastapi import HTTPException
from sqlalchemy.orm import Session

from app.core.utils import safe_json_loads, utcnow
from app.models.auth import User
from app.models.procurement import (
    MmGoodsReceipt,
    MmGrnLine,
    PrPoLine,
    PrPurchaseOrder,
    VpRfq,
    VpRfqBid,
    VpSupplier,
)
from app.modules.ai_copilot import ocr_service
from app.modules.integrations.service import dispatch_webhook_event
from app.modules.user_access_control.services.audit import record_audit
from app.modules.vendor_portal.schemas import (
    RfqCreatePayload,
    SupplierCreatePayload,
    VendorBidCreatePayload,
    VendorPortalInvoiceSubmit,
)


def ensure_vendor_portal_seed(db: Session, company_no: int, actor_user_no: int = 1) -> None:
    cid = int(company_no)
    ocr_service.ensure_procurement_3way_seed(db, cid, actor_user_no)

    existing_rfq = (
        db.query(VpRfq).filter(VpRfq.company_no == cid, VpRfq.is_active == 1).first()
    )
    if existing_rfq:
        return

    suppliers = (
        db.query(VpSupplier)
        .filter(VpSupplier.company_no == cid, VpSupplier.is_active == 1)
        .order_by(VpSupplier.supplier_no.asc())
        .all()
    )
    if not suppliers:
        return

    now = utcnow()
    rfq1 = VpRfq(
        rfq_code="RFQ-2026-0105",
        title="Q4 Retail POS Terminal Kits & Barcode Scanners",
        department_name="Retail Operations & IT",
        description="Supply of 30 wireless 2D barcode scanners and 30 high-speed thermal printers with 18-month warranty.",
        items_json=json.dumps([
            {"item_code": "HW-SCN2D", "item_name": "2D Wireless Barcode Scanner", "uom": "PCS", "qty": 30, "target_price": 155.0},
            {"item_code": "HW-PRT80", "item_name": "ESC/POS Thermal Printer 80mm", "uom": "PCS", "qty": 30, "target_price": 230.0},
        ]),
        currency_code="USD",
        estimated_budget=11550.00,
        closing_date=now + timedelta(days=10),
        status="OPEN",
        company_no=cid,
        created_by=actor_user_no,
    )
    rfq2 = VpRfq(
        rfq_code="RFQ-2026-0109",
        title="Eco-Friendly Corrugated Shipping Cartons (Annual Contract)",
        department_name="Central Distribution Warehouse",
        description="Heavy-duty 5-ply export cartons with NovaERP custom branding.",
        items_json=json.dumps([
            {"item_code": "ITM-PKG5", "item_name": "5-Ply Branded Shipping Carton (Large)", "uom": "PACK", "qty": 400, "target_price": 14.5},
        ]),
        currency_code="USD",
        estimated_budget=5800.00,
        closing_date=now + timedelta(days=14),
        status="OPEN",
        company_no=cid,
        created_by=actor_user_no,
    )
    db.add_all([rfq1, rfq2])
    db.flush()

    if len(suppliers) >= 2:
        db.add_all([
            VpRfqBid(
                rfq_no=rfq1.rfq_no,
                supplier_no=suppliers[0].supplier_no,
                bid_code="BID-2026-501",
                quoted_total=11220.00,
                tax_amount=841.50,
                discount_amount=180.00,
                delivery_lead_days=5,
                warranty_terms="24 Months Replacement",
                validity_days=30,
                items_json=json.dumps([
                    {"item_code": "HW-SCN2D", "item_name": "2D Wireless Barcode Scanner", "qty": 30, "unit_price": 152.0},
                    {"item_code": "HW-PRT80", "item_name": "ESC/POS Thermal Printer 80mm", "qty": 30, "unit_price": 222.0},
                ]),
                notes="Includes free on-site setup across Dhaka branches.",
                ai_score=93.40,
                status="SUBMITTED",
                company_no=cid,
                created_by=actor_user_no,
            ),
            VpRfqBid(
                rfq_no=rfq1.rfq_no,
                supplier_no=suppliers[1].supplier_no,
                bid_code="BID-2026-502",
                quoted_total=11680.00,
                tax_amount=876.00,
                discount_amount=0.00,
                delivery_lead_days=9,
                warranty_terms="18 Months Standard",
                validity_days=30,
                items_json=json.dumps([
                    {"item_code": "HW-SCN2D", "item_name": "2D Wireless Barcode Scanner", "qty": 30, "unit_price": 158.0},
                    {"item_code": "HW-PRT80", "item_name": "ESC/POS Thermal Printer 80mm", "qty": 30, "unit_price": 231.33},
                ]),
                notes="Ready stock available at Banani warehouse.",
                ai_score=84.20,
                status="SUBMITTED",
                company_no=cid,
                created_by=actor_user_no,
            ),
        ])
    db.commit()


def _compute_ai_bid_score(rfq: VpRfq, bid_total: float, lead_days: int, supplier_rating: float) -> float:
    budget = float(rfq.estimated_budget or 0)
    if budget > 0:
        price_ratio = min(1.3, max(0.6, bid_total / budget))
        price_score = max(35.0, min(100.0, 100.0 - (price_ratio - 0.85) * 90.0))
    else:
        price_score = 80.0
    lead_score = max(40.0, min(100.0, 100.0 - max(0, lead_days - 3) * 3.5))
    rating_score = min(100.0, max(50.0, supplier_rating * 20.0))
    return round(price_score * 0.55 + lead_score * 0.25 + rating_score * 0.20, 2)


def get_overview(db: Session, current_user: User) -> dict[str, Any]:
    cid = int(current_user.company_no)
    ensure_vendor_portal_seed(db, cid, current_user.user_no)

    suppliers = (
        db.query(VpSupplier)
        .filter(VpSupplier.company_no == cid, VpSupplier.is_active == 1)
        .order_by(VpSupplier.supplier_no.asc())
        .all()
    )
    sup_map = {s.supplier_no: s for s in suppliers}

    rfqs = (
        db.query(VpRfq)
        .filter(VpRfq.company_no == cid, VpRfq.is_active == 1)
        .order_by(VpRfq.rfq_no.desc())
        .all()
    )
    bids = (
        db.query(VpRfqBid)
        .filter(VpRfqBid.company_no == cid, VpRfqBid.is_active == 1)
        .order_by(VpRfqBid.ai_score.desc(), VpRfqBid.bid_no.desc())
        .all()
    )
    bids_by_rfq: dict[int, list[dict[str, Any]]] = {}
    for b in bids:
        s = sup_map.get(b.supplier_no)
        bids_by_rfq.setdefault(b.rfq_no, []).append(
            {
                "bid_no": b.bid_no,
                "rfq_no": b.rfq_no,
                "bid_code": b.bid_code,
                "supplier_no": b.supplier_no,
                "supplier_name": s.supplier_name if s else f"Supplier #{b.supplier_no}",
                "supplier_rating": float(s.rating or 4.5) if s else 4.5,
                "quoted_total": float(b.quoted_total or 0),
                "tax_amount": float(b.tax_amount or 0),
                "discount_amount": float(b.discount_amount or 0),
                "delivery_lead_days": b.delivery_lead_days,
                "warranty_terms": b.warranty_terms,
                "items": safe_json_loads(b.items_json, []),
                "notes": b.notes,
                "ai_score": float(b.ai_score or 0),
                "status": b.status,
                "created_at": b.created_at,
            }
        )

    pos = ocr_service.list_purchase_orders_for_matching(db, cid, current_user.user_no)
    matches = ocr_service.list_invoice_matches(db, cid, current_user.user_no)

    return {
        "kpis": {
            "approved_suppliers": len(suppliers),
            "open_rfqs": sum(1 for r in rfqs if r.status == "OPEN"),
            "submitted_bids": len(bids),
            "active_pos": len(pos),
            "matched_invoices": len(matches),
        },
        "suppliers": [
            {
                "supplier_no": s.supplier_no,
                "supplier_code": s.supplier_code,
                "supplier_name": s.supplier_name,
                "contact_person": s.contact_person,
                "email": s.email,
                "phone": s.phone,
                "tax_id": s.tax_id,
                "category": s.category,
                "payment_terms": s.payment_terms,
                "rating": float(s.rating or 4.5),
                "portal_access_code": s.portal_access_code,
                "portal_enabled": bool(s.portal_enabled),
                "status": s.status,
            }
            for s in suppliers
        ],
        "rfqs": [
            {
                "rfq_no": r.rfq_no,
                "rfq_code": r.rfq_code,
                "title": r.title,
                "department_name": r.department_name,
                "description": r.description,
                "items": safe_json_loads(r.items_json, []),
                "currency_code": r.currency_code,
                "estimated_budget": float(r.estimated_budget or 0),
                "closing_date": r.closing_date,
                "status": r.status,
                "awarded_bid_no": r.awarded_bid_no,
                "awarded_po_no": r.awarded_po_no,
                "bids": bids_by_rfq.get(r.rfq_no, []),
                "created_at": r.created_at,
            }
            for r in rfqs
        ],
        "purchase_orders": pos,
        "invoice_matches": matches[:10],
    }


def create_supplier(
    db: Session,
    payload: SupplierCreatePayload,
    current_user: User,
) -> dict[str, Any]:
    cid = int(current_user.company_no)
    code = payload.supplier_code.strip().upper()
    dup = (
        db.query(VpSupplier)
        .filter(VpSupplier.company_no == cid, VpSupplier.supplier_code == code)
        .first()
    )
    if dup:
        raise HTTPException(status_code=409, detail=f"Supplier code {code} already exists")

    s = VpSupplier(
        supplier_code=code,
        supplier_name=payload.supplier_name.strip(),
        contact_person=payload.contact_person,
        email=payload.email,
        phone=payload.phone,
        tax_id=payload.tax_id,
        address=payload.address,
        category=payload.category,
        payment_terms=payload.payment_terms,
        rating=4.50,
        portal_access_code=f"VP-{code}-{cid}",
        portal_enabled=1,
        status="APPROVED",
        company_no=cid,
        created_by=current_user.user_no,
    )
    db.add(s)
    db.commit()
    db.refresh(s)
    return {
        "supplier_no": s.supplier_no,
        "supplier_code": s.supplier_code,
        "supplier_name": s.supplier_name,
        "portal_access_code": s.portal_access_code,
        "status": s.status,
    }


def create_rfq(
    db: Session,
    payload: RfqCreatePayload,
    current_user: User,
) -> dict[str, Any]:
    cid = int(current_user.company_no)
    now = utcnow()
    code = f"RFQ-{now.strftime('%Y-%m%d%H%M')}"
    items_data = [it.model_dump() for it in payload.items]
    budget = round(sum(float(it["qty"]) * float(it["target_price"]) for it in items_data), 2)

    rfq = VpRfq(
        rfq_code=code,
        title=payload.title.strip(),
        department_name=payload.department_name.strip(),
        description=payload.description,
        items_json=json.dumps(items_data),
        currency_code=payload.currency_code,
        estimated_budget=budget,
        closing_date=now + timedelta(days=payload.closing_days),
        status="OPEN",
        company_no=cid,
        created_by=current_user.user_no,
    )
    db.add(rfq)
    db.commit()
    db.refresh(rfq)
    return {
        "rfq_no": rfq.rfq_no,
        "rfq_code": rfq.rfq_code,
        "title": rfq.title,
        "estimated_budget": float(rfq.estimated_budget or 0),
        "status": rfq.status,
    }


def submit_vendor_bid(
    db: Session,
    rfq_no: int,
    payload: VendorBidCreatePayload,
    current_user: User,
) -> dict[str, Any]:
    cid = int(current_user.company_no)
    rfq = (
        db.query(VpRfq)
        .filter(VpRfq.rfq_no == rfq_no, VpRfq.company_no == cid, VpRfq.is_active == 1)
        .first()
    )
    if not rfq:
        raise HTTPException(status_code=404, detail="RFQ not found")
    if rfq.status == "AWARDED":
        raise HTTPException(status_code=400, detail="RFQ is already awarded")

    supplier = (
        db.query(VpSupplier)
        .filter(
            VpSupplier.supplier_no == payload.supplier_no,
            VpSupplier.company_no == cid,
            VpSupplier.is_active == 1,
        )
        .first()
    )
    if not supplier:
        raise HTTPException(status_code=404, detail="Supplier not found")

    ai_score = _compute_ai_bid_score(
        rfq,
        payload.quoted_total,
        payload.delivery_lead_days,
        float(supplier.rating or 4.5),
    )
    bid = VpRfqBid(
        rfq_no=rfq.rfq_no,
        supplier_no=supplier.supplier_no,
        bid_code=f"BID-{utcnow().strftime('%Y%m%d%H%M%S')}",
        quoted_total=payload.quoted_total,
        tax_amount=payload.tax_amount,
        discount_amount=payload.discount_amount,
        delivery_lead_days=payload.delivery_lead_days,
        warranty_terms=payload.warranty_terms,
        items_json=json.dumps(payload.items),
        notes=payload.notes,
        ai_score=ai_score,
        status="SUBMITTED",
        company_no=cid,
        created_by=current_user.user_no,
    )
    db.add(bid)
    db.commit()
    db.refresh(bid)
    return {
        "bid_no": bid.bid_no,
        "bid_code": bid.bid_code,
        "rfq_no": bid.rfq_no,
        "supplier_name": supplier.supplier_name,
        "quoted_total": float(bid.quoted_total or 0),
        "ai_score": float(bid.ai_score or 0),
        "status": bid.status,
    }


def award_rfq_bid(
    db: Session,
    rfq_no: int,
    bid_no: int,
    current_user: User,
) -> dict[str, Any]:
    """Awards a vendor bid and automatically creates a live Purchase Order & QA GRN ready for 3-Way Match."""
    cid = int(current_user.company_no)
    rfq = (
        db.query(VpRfq)
        .filter(VpRfq.rfq_no == rfq_no, VpRfq.company_no == cid, VpRfq.is_active == 1)
        .first()
    )
    if not rfq:
        raise HTTPException(status_code=404, detail="RFQ not found")

    bid = (
        db.query(VpRfqBid)
        .filter(
            VpRfqBid.bid_no == bid_no,
            VpRfqBid.rfq_no == rfq.rfq_no,
            VpRfqBid.company_no == cid,
            VpRfqBid.is_active == 1,
        )
        .first()
    )
    if not bid:
        raise HTTPException(status_code=404, detail="Bid not found for this RFQ")

    supplier = db.query(VpSupplier).filter(VpSupplier.supplier_no == bid.supplier_no).first()
    supplier_name = supplier.supplier_name if supplier else f"Supplier #{bid.supplier_no}"

    all_bids = db.query(VpRfqBid).filter(VpRfqBid.rfq_no == rfq.rfq_no, VpRfqBid.is_active == 1).all()
    for b in all_bids:
        b.status = "AWARDED" if b.bid_no == bid.bid_no else "REJECTED"
        b.updated_by = current_user.user_no

    now = utcnow()
    subtotal = round(float(bid.quoted_total or 0), 2)
    tax = round(float(bid.tax_amount or 0), 2)
    total = round(subtotal + tax, 2)
    po_code = f"PO-{now.strftime('%Y-%m%d%H%M')}"

    po = PrPurchaseOrder(
        po_code=po_code,
        supplier_no=bid.supplier_no,
        supplier_name=supplier_name,
        rfq_no=rfq.rfq_no,
        currency_code=rfq.currency_code,
        subtotal_amount=subtotal,
        tax_amount=tax,
        total_amount=total,
        expected_delivery=now + timedelta(days=int(bid.delivery_lead_days or 7)),
        status="VERIFIED",
        notes=f"Auto-generated from Vendor Portal award {rfq.rfq_code} / {bid.bid_code}",
        company_no=cid,
        created_by=current_user.user_no,
    )
    db.add(po)
    db.flush()

    rfq_items = safe_json_loads(bid.items_json, []) or safe_json_loads(rfq.items_json, [])
    created_po_lines: list[PrPoLine] = []
    for idx, it in enumerate(rfq_items):
        qty = float(it.get("qty") or 1)
        price = float(
            it.get("unit_price")
            or it.get("target_price")
            or (subtotal / max(1, len(rfq_items)) / max(1, qty))
        )
        pl = PrPoLine(
            po_no=po.po_no,
            item_code=it.get("item_code") or f"ITM-{idx + 1}",
            item_name=it.get("item_name") or f"RFQ Item {idx + 1}",
            uom_code=it.get("uom") or "PCS",
            ordered_qty=qty,
            unit_price=round(price, 2),
            line_total=round(qty * price, 2),
            company_no=cid,
            created_by=current_user.user_no,
        )
        db.add(pl)
        created_po_lines.append(pl)
    db.flush()

    grn = MmGoodsReceipt(
        grn_code=f"GRN-{now.strftime('%Y-%m%d%H%M')}",
        po_no=po.po_no,
        challan_no=f"CH-{bid.bid_code}",
        store_name="Central Distribution Store",
        qa_status="PASSED",
        company_no=cid,
        created_by=current_user.user_no,
    )
    db.add(grn)
    db.flush()
    for pl in created_po_lines:
        db.add(
            MmGrnLine(
                grn_no=grn.grn_no,
                po_line_no=pl.po_line_no,
                item_code=pl.item_code,
                item_name=pl.item_name,
                received_qty=pl.ordered_qty,
                qa_passed_qty=pl.ordered_qty,
                qa_rejected_qty=0,
                company_no=cid,
                created_by=current_user.user_no,
            )
        )

    rfq.status = "AWARDED"
    rfq.awarded_bid_no = bid.bid_no
    rfq.awarded_po_no = po.po_no
    rfq.updated_by = current_user.user_no

    record_audit(
        db,
        actor=current_user,
        company_no=cid,
        module_code="PR",
        action="RFQ_AWARD_TO_PO",
        resource="pr_purchase_orders",
        record_id=str(po.po_no),
        outcome="SUCCESS",
        after={"rfq_code": rfq.rfq_code, "bid_code": bid.bid_code, "po_code": po.po_code, "total": total},
    )
    db.commit()

    dispatch_webhook_event(
        db,
        company_no=cid,
        event_type="rfq.awarded",
        payload={"rfq_code": rfq.rfq_code, "po_code": po.po_code, "supplier": supplier_name, "total_amount": total},
        actor_user_no=current_user.user_no,
    )

    return {
        "rfq_no": rfq.rfq_no,
        "rfq_status": rfq.status,
        "awarded_bid_no": bid.bid_no,
        "po_no": po.po_no,
        "po_code": po.po_code,
        "grn_code": grn.grn_code,
        "total_amount": total,
    }


def vendor_submit_invoice(
    db: Session,
    payload: VendorPortalInvoiceSubmit,
    current_user: User,
) -> dict[str, Any]:
    """Allows a vendor to submit an invoice against an awarded PO, triggering AI 3-Way Matching."""
    result = ocr_service.analyze_and_match_invoice(
        db,
        current_user,
        po_no=payload.po_no,
        invoice_number=payload.invoice_number,
        invoice_date=payload.invoice_date,
        tax_amount=payload.tax_amount,
        extracted_lines=payload.lines,
        source_filename=f"vendor-portal-{payload.invoice_number}.json",
    )
    dispatch_webhook_event(
        db,
        company_no=int(current_user.company_no),
        event_type="invoice.matched",
        payload={
            "invoice_number": result["invoice_number"],
            "po_code": result["po_code"],
            "match_status": result["match_status"],
            "variance_amount": result["variance_amount"],
        },
        actor_user_no=current_user.user_no,
    )
    return result
