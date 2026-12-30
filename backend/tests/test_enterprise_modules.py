"""End-to-end automated verification suite for NovaERP Enterprise Modules:
- LLM-Powered RBAC-Aware Nova Copilot (English + Bengali + RBAC tool gating)
- AI Invoice OCR & Automated 3-Way Matching (clean match, variance mismatch, file upload, approve/dispute)
- Offline-First PWA POS Sync (idempotent batch sync + offline flag + revenue ledger)
- Omnichannel Connectors (SSLCommerz, bKash, Stripe, Shopify, Pathao, Steadfast) & HMAC-SHA256 Webhooks
- Self-Service Vendor Portal (RFQ -> Bid AI Scoring -> 1-Click Award to PO/GRN -> Vendor Invoice Match)
"""

from __future__ import annotations

import io
import secrets

import pytest
from fastapi.testclient import TestClient

from app.core.database import SessionLocal
from app.core.rate_limit import rate_limiter
from app.core.security import hash_password
from app.main import app
from app.models.auth import User, UserTrustedDevice
from app.models import (
    AiCopilotSession,
    AiInvoiceMatch,
    IntWebhook,
    PosReceiptRecord,
    PosShift,
    PrPurchaseOrder,
    VpRfq,
    VpSupplier,
)
from app.modules.user_access_control.services.authorization import invalidate_access_cache

API = "/api/v1"


def _device(tag: str) -> dict:
    return {
        "device_fingerprint": f"fp-p3-{tag}-abcdef1234567890",
        "device_name": f"Phase3 Pytest ({tag})",
        "browser": "Chrome",
        "os": "Windows",
    }


@pytest.fixture(scope="module")
def client():
    with TestClient(app) as c:
        yield c


@pytest.fixture(scope="module")
def p3_ctx(client: TestClient):
    run_id = secrets.token_hex(4)
    db = SessionLocal()
    created_users: list[int] = []
    created_rfqs: list[int] = []
    created_pos: list[int] = []
    created_matches: list[int] = []
    created_webhooks: list[int] = []
    created_receipt_ids: list[str] = []
    created_shift_ids: list[str] = []
    created_suppliers: list[int] = []

    try:
        admin_email = f"p3admin-{run_id}@novaerp.com"
        std_email = f"p3std-{run_id}@novaerp.com"
        password = f"Phase3!Pass{run_id}"

        admin = User(
            full_name="Phase3 Admin",
            email=admin_email,
            password_hash=hash_password(password),
            role="admin",
            company_no=1,
            created_by=1,
        )
        std = User(
            full_name="Phase3 Restricted User",
            email=std_email,
            password_hash=hash_password(password),
            role="member",
            company_no=1,
            created_by=1,
        )
        db.add_all([admin, std])
        db.flush()
        created_users.extend([admin.user_no, std.user_no])

        for u, tag in ((admin, f"adm-{run_id}"), (std, f"std-{run_id}")):
            db.add(
                UserTrustedDevice(
                    user_id=u.user_no,
                    device_fingerprint=_device(tag)["device_fingerprint"],
                    device_name=_device(tag)["device_name"],
                    browser="Chrome",
                    os="Windows",
                    ip_address="127.0.0.1",
                    is_trusted=1,
                    company_no=1,
                    created_by=u.user_no,
                )
            )
        db.commit()
        invalidate_access_cache()

        def _login(email: str, tag: str) -> dict[str, str]:
            rate_limiter.clear_failed_logins(email)
            resp = client.post(
                f"{API}/auth/login",
                json={"email": email, "password": password, "device": _device(tag)},
            )
            assert resp.status_code == 200, resp.text
            token = resp.json()["access_token"]
            return {"Authorization": f"Bearer {token}"}

        yield {
            "run_id": run_id,
            "admin_headers": _login(admin_email, f"adm-{run_id}"),
            "std_headers": _login(std_email, f"std-{run_id}"),
            "admin_user_no": admin.user_no,
            "std_user_no": std.user_no,
            "created_rfqs": created_rfqs,
            "created_pos": created_pos,
            "created_matches": created_matches,
            "created_webhooks": created_webhooks,
            "created_receipt_ids": created_receipt_ids,
            "created_shift_ids": created_shift_ids,
            "created_suppliers": created_suppliers,
        }
    finally:
        if created_matches:
            db.query(AiInvoiceMatch).filter(AiInvoiceMatch.match_no.in_(created_matches)).delete(synchronize_session=False)
        if created_pos:
            db.query(PrPurchaseOrder).filter(PrPurchaseOrder.po_no.in_(created_pos)).delete(synchronize_session=False)
        if created_rfqs:
            db.query(VpRfq).filter(VpRfq.rfq_no.in_(created_rfqs)).delete(synchronize_session=False)
        if created_suppliers:
            db.query(VpSupplier).filter(VpSupplier.supplier_no.in_(created_suppliers)).delete(synchronize_session=False)
        if created_webhooks:
            db.query(IntWebhook).filter(IntWebhook.webhook_no.in_(created_webhooks)).delete(synchronize_session=False)
        if created_receipt_ids:
            db.query(PosReceiptRecord).filter(PosReceiptRecord.client_receipt_id.in_(created_receipt_ids)).delete(synchronize_session=False)
        if created_shift_ids:
            db.query(PosShift).filter(PosShift.client_shift_id.in_(created_shift_ids)).delete(synchronize_session=False)
        if created_users:
            db.query(AiCopilotSession).filter(AiCopilotSession.user_no.in_(created_users)).delete(synchronize_session=False)
            db.query(User).filter(User.user_no.in_(created_users)).delete(synchronize_session=False)
        db.commit()
        db.close()


def test_ai_copilot_bilingual_and_rbac_enforcement(client: TestClient, p3_ctx: dict):
    # 1. Runtime status
    st = client.get(f"{API}/ai/status", headers=p3_ctx["admin_headers"])
    assert st.status_code == 200
    assert st.json()["rbac_enforced"] is True

    # 2. Admin runs English + Bengali ERP intelligence prompt
    res_en = client.post(
        f"{API}/ai/copilot/chat",
        headers=p3_ctx["admin_headers"],
        json={"prompt": "Give me a workspace summary, POS sales, invoice matches, and connectors status."},
    )
    assert res_en.status_code == 200, res_en.text
    body_en = res_en.json()
    session_no = body_en["session"]["session_no"]
    tool_calls = body_en["assistant_message"]["tool_calls"]
    assert len(tool_calls) >= 3
    assert all(tc["allowed"] is True for tc in tool_calls)

    # Bengali follow-up in same session
    res_bn = client.post(
        f"{API}/ai/copilot/chat",
        headers=p3_ctx["admin_headers"],
        json={
            "session_no": session_no,
            "prompt": "আমার ইনভেন্টরি ও স্টোর রিপোর্ট বাংলায় দাও",
            "language": "bn",
        },
    )
    assert res_bn.status_code == 200, res_bn.text
    assert "ইনভেন্টরি" in res_bn.json()["assistant_message"]["content"]

    # 3. Standard user WITHOUT POS/Procurement roles -> tools MUST be RBAC-blocked
    res_std = client.post(
        f"{API}/ai/copilot/chat",
        headers=p3_ctx["std_headers"],
        json={"prompt": "Show POS sales revenue and procurement invoice matches."},
    )
    assert res_std.status_code == 200, res_std.text
    std_tools = res_std.json()["assistant_message"]["tool_calls"]
    assert any(tc["allowed"] is False for tc in std_tools)
    assert "RBAC" in res_std.json()["assistant_message"]["content"]


def test_ai_invoice_ocr_3way_match_and_upload(client: TestClient, p3_ctx: dict):
    pos_resp = client.get(f"{API}/ai/invoice-ocr/purchase-orders", headers=p3_ctx["admin_headers"])
    assert pos_resp.status_code == 200
    pos_list = pos_resp.json()
    assert len(pos_list) >= 2
    clean_po = next(p for p in pos_list if p["po_code"] == "PO-2026-0412")

    # 1. Exact clean 3-way match via OCR text
    clean_text = (
        f"INVOICE NO: INV-CLEAN-{p3_ctx['run_id']}\n"
        f"PO REF: {clean_po['po_code']}\n"
        f"VENDOR: {clean_po['supplier_name']}\n"
        f"TAX: {clean_po['tax_amount']}\n"
        "ITM-TP80 | 80mm Thermal POS Receipt Rolls (Box 50) | 100 | 36.00\n"
        "ITM-PKG2 | Corrugated Shipping Cartons (Heavy Duty) | 120 | 15.00\n"
    )
    m_clean = client.post(
        f"{API}/ai/invoice-ocr/analyze",
        headers=p3_ctx["admin_headers"],
        json={"po_no": clean_po["po_no"], "raw_text": clean_text},
    )
    assert m_clean.status_code == 201, m_clean.text
    mc = m_clean.json()
    p3_ctx["created_matches"].append(mc["match_no"])
    assert mc["match_status"] == "MATCHED"
    assert abs(mc["variance_amount"]) <= 0.01
    assert len(mc["discrepancies"]) == 0

    # Approve clean match
    dec = client.post(
        f"{API}/ai/invoice-ocr/matches/{mc['match_no']}/decide",
        headers=p3_ctx["admin_headers"],
        json={"decision": "APPROVED", "notes": "Pytest clean approval"},
    )
    assert dec.status_code == 200
    assert dec.json()["approval_status"] == "APPROVED"

    # 2. Over-billed + price spike variance detection via multipart file upload
    bad_text = (
        f"INVOICE NO: INV-BAD-{p3_ctx['run_id']}\n"
        f"PO REF: {clean_po['po_code']}\n"
        "ITM-TP80 | 80mm Thermal POS Receipt Rolls (Box 50) | 115 | 44.00\n"
        "ITM-PKG2 | Corrugated Shipping Cartons (Heavy Duty) | 120 | 15.00\n"
    ).encode("utf-8")
    m_bad = client.post(
        f"{API}/ai/invoice-ocr/upload",
        headers=p3_ctx["admin_headers"],
        files={"file": ("variance_invoice.txt", io.BytesIO(bad_text), "text/plain")},
        data={"po_no": str(clean_po["po_no"])},
    )
    assert m_bad.status_code == 201, m_bad.text
    mb = m_bad.json()
    p3_ctx["created_matches"].append(mb["match_no"])
    assert mb["match_status"] == "MISMATCH"
    assert mb["variance_amount"] > 0
    codes = {d["code"] for d in mb["discrepancies"]}
    assert "OVER_BILLED_QTY" in codes


def test_offline_first_pos_idempotent_sync(client: TestClient, p3_ctx: dict):
    rid = f"offline-rec-{p3_ctx['run_id']}"
    sid = f"offline-shf-{p3_ctx['run_id']}"
    p3_ctx["created_receipt_ids"].append(rid)
    p3_ctx["created_shift_ids"].append(sid)

    payload = {
        "shifts": [
            {
                "shiftId": sid,
                "terminalId": "POS-DHK-01",
                "branchName": "Gulshan Flagship",
                "cashierName": "Phase3 Cashier",
                "openingFloat": 500.0,
                "status": "OPEN",
                "events": [],
            }
        ],
        "receipts": [
            {
                "id": rid,
                "receiptNumber": f"POS-{p3_ctx['run_id']}",
                "shiftId": sid,
                "branchId": "br-1",
                "branchName": "Gulshan Flagship",
                "cashierName": "Phase3 Cashier",
                "customerName": "Walk-in Customer",
                "channel": "IN_STORE",
                "subtotal": 200.0,
                "taxTotal": 15.0,
                "grandTotal": 215.0,
                "paidTotal": 215.0,
                "status": "COMPLETED",
                "syncedFromOffline": True,
                "items": [{"name": "Wireless Scanner", "qty": 1, "unitPrice": 200.0}],
                "tenders": [{"method": "cash", "amount": 215.0}],
            }
        ],
    }

    r1 = client.post(f"{API}/pos/sync", headers=p3_ctx["admin_headers"], json=payload)
    assert r1.status_code == 200, r1.text
    assert rid in r1.json()["synced_receipt_ids"]

    # Second identical sync must be idempotent (updated, not duplicated)
    r2 = client.post(f"{API}/pos/sync", headers=p3_ctx["admin_headers"], json=payload)
    assert r2.status_code == 200, r2.text
    assert rid in r2.json()["updated_receipt_ids"]

    ledger = client.get(f"{API}/pos/receipts", headers=p3_ctx["admin_headers"])
    assert ledger.status_code == 200
    assert ledger.json()["summary"]["offline_synced_count"] >= 1


def test_omnichannel_connectors_and_hmac_webhooks(client: TestClient, p3_ctx: dict):
    ov = client.get(f"{API}/integrations/overview", headers=p3_ctx["admin_headers"])
    assert ov.status_code == 200, ov.text
    connectors = ov.json()["connectors"]
    providers = {c["provider"] for c in connectors}
    assert {"sslcommerz", "bkash", "stripe", "shopify", "pathao", "steadfast"}.issubset(providers)

    # Create HMAC webhook
    wh = client.post(
        f"{API}/integrations/webhooks",
        headers=p3_ctx["admin_headers"],
        json={
            "name": f"Pytest Hook {p3_ctx['run_id']}",
            "target_url": "https://hooks.example.com/novaerp-test",
            "events": ["payment.settled", "order.synced"],
            "is_enabled": True,
        },
    )
    assert wh.status_code == 201, wh.text
    wh_no = wh.json()["webhook_no"]
    p3_ctx["created_webhooks"].append(wh_no)
    assert wh.json()["signing_secret"].startswith("whsec_")

    # Trigger live connector sync (should also dispatch webhook!)
    bkash = next(c for c in connectors if c["provider"] == "bkash")
    sync_res = client.post(
        f"{API}/integrations/connectors/{bkash['connector_no']}/sync",
        headers=p3_ctx["admin_headers"],
    )
    assert sync_res.status_code == 200, sync_res.text
    assert sync_res.json()["webhooks_dispatched"] >= 1

    # Explicit HMAC webhook test ping
    ping = client.post(
        f"{API}/integrations/webhooks/{wh_no}/test",
        headers=p3_ctx["admin_headers"],
        json={"event_type": "order.synced", "live_http": False},
    )
    assert ping.status_code == 200
    assert ping.json()["deliveries"][0]["signature_header"].startswith("sha256=")


def test_vendor_portal_rfq_bid_award_and_invoice_3way(client: TestClient, p3_ctx: dict):
    ov = client.get(f"{API}/vendor-portal/overview", headers=p3_ctx["admin_headers"])
    assert ov.status_code == 200, ov.text
    suppliers = ov.json()["suppliers"]
    assert len(suppliers) >= 1

    # 1. Publish RFQ
    rfq = client.post(
        f"{API}/vendor-portal/rfqs",
        headers=p3_ctx["admin_headers"],
        json={
            "title": f"Pytest Thermal Labels {p3_ctx['run_id']}",
            "department_name": "Warehouse Ops",
            "items": [{"item_code": "LBL-4X6", "item_name": "4x6 Shipping Labels", "qty": 50, "target_price": 12.0}],
        },
    )
    assert rfq.status_code == 201, rfq.text
    rfq_no = rfq.json()["rfq_no"]
    p3_ctx["created_rfqs"].append(rfq_no)

    # 2. Submit Vendor Bid
    bid = client.post(
        f"{API}/vendor-portal/rfqs/{rfq_no}/bids",
        headers=p3_ctx["admin_headers"],
        json={
            "supplier_no": suppliers[0]["supplier_no"],
            "quoted_total": 575.0,
            "tax_amount": 43.13,
            "delivery_lead_days": 4,
            "warranty_terms": "12 Months",
        },
    )
    assert bid.status_code == 201, bid.text
    bid_no = bid.json()["bid_no"]
    assert bid.json()["ai_score"] > 70

    # 3. 1-Click Award Bid -> Auto PO & GRN
    award = client.post(
        f"{API}/vendor-portal/rfqs/{rfq_no}/award/{bid_no}",
        headers=p3_ctx["admin_headers"],
    )
    assert award.status_code == 200, award.text
    po_no = award.json()["po_no"]
    p3_ctx["created_pos"].append(po_no)
    assert award.json()["rfq_status"] == "AWARDED"

    # 4. Vendor directly submits invoice against awarded PO -> triggers AI 3-Way Match!
    inv = client.post(
        f"{API}/vendor-portal/submit-invoice",
        headers=p3_ctx["admin_headers"],
        json={"po_no": po_no, "invoice_number": f"VINV-{p3_ctx['run_id']}"},
    )
    assert inv.status_code == 201, inv.text
    p3_ctx["created_matches"].append(inv.json()["match_no"])
    assert inv.json()["match_status"] == "MATCHED"


def test_executive_dashboard_and_procurement_live_aggregates(client: TestClient, p3_ctx: dict):
    dash = client.get(f"{API}/dashboard/summary", headers=p3_ctx["admin_headers"])
    assert dash.status_code == 200, dash.text
    body = dash.json()
    assert "enterprise" in body
    ent = body["enterprise"]
    for key in (
        "catalog_items",
        "stores_count",
        "pos_receipts_count",
        "pos_revenue",
        "approved_suppliers",
        "open_rfqs",
        "active_pos",
        "pending_invoice_matches",
        "total_connectors",
        "connected_connectors",
    ):
        assert key in ent
    assert isinstance(body["recent_pos_receipts"], list)
    assert isinstance(body["recent_invoice_matches"], list)
    assert isinstance(body["recent_synced_transactions"], list)

    pr_ov = client.get(f"{API}/procurement/overview", headers=p3_ctx["admin_headers"])
    assert pr_ov.status_code == 200, pr_ov.text
    pr_body = pr_ov.json()
    assert pr_body["code"] == "PR"
    assert pr_body["supplier_count"] >= 0
    assert pr_body["purchase_order_count"] >= 0
