"""RBAC/ABAC-Aware LLM-Powered Nova Copilot Service.

Features:
- Resolves the caller's exact EffectiveAccess (RBAC roles, permissions, ABAC scopes).
- Only executes ERP data tools the caller is authorized to inspect (default-deny).
- Supports OpenAI / Gemini / OpenAI-compatible providers when AI_API_KEY is configured,
  and automatically falls back to a bilingual (English + Bengali) grounded agentic
  synthesizer when running locally without external API keys.
- Persists sessions, tool call traces, citations, and RBAC scope metadata in PostgreSQL.
"""

from __future__ import annotations

import json
import re
import time
from typing import Any

import httpx
from fastapi import HTTPException
from sqlalchemy import func
from sqlalchemy.orm import Session

from app.core.config import settings
from app.core.utils import safe_json_loads as _safe_json_loads, utcnow as _utcnow
from app.core.ws_manager import ws_manager
from app.models.auth import Company, User, UserTrustedDevice
from app.models.material_management import HRDeptInfo, MMItemInfo
from app.models.ai_copilot import AiCopilotMessage, AiCopilotSession, AiInvoiceMatch
from app.models.integrations import IntConnector, IntSyncTransaction
from app.models.pos import PosReceiptRecord
from app.models.procurement import PrPurchaseOrder, VpRfq, VpRfqBid, VpSupplier
from app.models.user_access_control import SecSecurityEvent
from typing import TYPE_CHECKING

if TYPE_CHECKING:
    from app.modules.user_access_control.services.authorization import EffectiveAccess

_BENGALI_RE = re.compile(r"[\u0980-\u09FF]")


def _is_bengali(text: str, lang_pref: str = "auto") -> bool:
    if lang_pref.lower() in ("bn", "bengali", "bangla"):
        return True
    if lang_pref.lower() in ("en", "english"):
        return False
    return bool(_BENGALI_RE.search(text or ""))


def get_ai_runtime_status() -> dict[str, Any]:
    has_key = bool(settings.AI_API_KEY.strip())
    provider = settings.AI_PROVIDER.strip().lower()
    if has_key and provider in ("auto", "openai", "gemini", "anthropic"):
        active_provider = "openai" if provider == "auto" else provider
        model_name = settings.AI_MODEL or "gpt-4o-mini"
        mode = "llm-cloud"
    else:
        active_provider = "local-agent"
        model_name = "nova-erp-agent-v3"
        mode = "grounded-local-agent"
    return {
        "mode": mode,
        "provider": active_provider,
        "model": model_name,
        "llm_configured": has_key,
        "rbac_enforced": True,
        "supported_languages": ["en", "bn"],
    }


def _serialize_message(msg: AiCopilotMessage) -> dict[str, Any]:
    return {
        "message_no": msg.message_no,
        "session_no": msg.session_no,
        "role": msg.role,
        "content": msg.content,
        "provider": msg.provider,
        "model_name": msg.model_name,
        "tool_calls": _safe_json_loads(msg.tool_calls_json, []),
        "citations": _safe_json_loads(msg.citations_json, []),
        "suggested_actions": _safe_json_loads(msg.suggested_actions_json, []),
        "rbac_scope": _safe_json_loads(msg.rbac_scope_json, {}),
        "latency_ms": msg.latency_ms,
        "created_at": msg.created_at,
    }


def _serialize_session(db: Session, sess: AiCopilotSession) -> dict[str, Any]:
    msg_count = (
        db.query(func.count(AiCopilotMessage.message_no))
        .filter(AiCopilotMessage.session_no == sess.session_no, AiCopilotMessage.is_active == 1)
        .scalar()
        or 0
    )
    return {
        "session_no": sess.session_no,
        "title": sess.title,
        "provider": sess.provider,
        "model_name": sess.model_name,
        "language_pref": sess.language_pref,
        "last_message_at": sess.last_message_at,
        "message_count": int(msg_count),
    }


def list_sessions(db: Session, user: User) -> list[dict[str, Any]]:
    rows = (
        db.query(AiCopilotSession)
        .filter(
            AiCopilotSession.company_no == user.company_no,
            AiCopilotSession.user_no == user.user_no,
            AiCopilotSession.is_active == 1,
        )
        .order_by(AiCopilotSession.last_message_at.desc(), AiCopilotSession.session_no.desc())
        .limit(25)
        .all()
    )
    return [_serialize_session(db, r) for r in rows]


def create_session(
    db: Session, user: User, *, title: str = "New Copilot Session", language_pref: str = "auto"
) -> dict[str, Any]:
    status_info = get_ai_runtime_status()
    sess = AiCopilotSession(
        user_no=user.user_no,
        title=(title or "New Copilot Session").strip()[:200],
        provider=status_info["provider"],
        model_name=status_info["model"],
        language_pref=language_pref or "auto",
        last_message_at=_utcnow(),
        company_no=user.company_no,
        created_by=user.user_no,
    )
    db.add(sess)
    db.commit()
    db.refresh(sess)
    return _serialize_session(db, sess)


def get_session_messages(db: Session, user: User, session_no: int) -> list[dict[str, Any]]:
    sess = (
        db.query(AiCopilotSession)
        .filter(
            AiCopilotSession.session_no == session_no,
            AiCopilotSession.company_no == user.company_no,
            AiCopilotSession.user_no == user.user_no,
            AiCopilotSession.is_active == 1,
        )
        .first()
    )
    if not sess:
        raise HTTPException(status_code=404, detail="Copilot session not found")

    msgs = (
        db.query(AiCopilotMessage)
        .filter(AiCopilotMessage.session_no == sess.session_no, AiCopilotMessage.is_active == 1)
        .order_by(AiCopilotMessage.message_no.asc())
        .all()
    )
    return [_serialize_message(m) for m in msgs]


# ---------------------------------------------------------------------------
# RBAC-Aware Live ERP Tools
# ---------------------------------------------------------------------------


def _select_intents(prompt: str) -> set[str]:
    lower = (prompt or "").lower()
    intents: set[str] = set()

    if any(k in lower for k in ("summary", "overview", "kpi", "dashboard", "status", "সারসংক্ষেপ", "রিপোর্ট", "স্ট্যাটাস")):
        intents.add("overview")
    if any(k in lower for k in ("item", "stock", "inventory", "reorder", "catalog", "store", "warehouse", "পণ্য", "স্টক", "ইনভেন্টরি", "গুদাম")):
        intents.add("inventory")
    if any(k in lower for k in ("pos", "sale", "sales", "revenue", "receipt", "offline", "বিক্রি", "সেলস", "রিসিপ্ট")):
        intents.add("pos")
    if any(k in lower for k in ("invoice", "ocr", "3-way", "three-way", "match", "po", "purchase", "rfq", "vendor", "supplier", "bid", "ইনভয়েস", "সাপ্লায়ার", "ক্রয়", "কোটেশন")):
        intents.add("procurement")
    if any(k in lower for k in ("connector", "webhook", "bkash", "nagad", "sslcommerz", "stripe", "shopify", "woocommerce", "pathao", "steadfast", "courier", "payment", "ecommerce", "ই-কমার্স", "পেমেন্ট", "কুরিয়ার")):
        intents.add("omnichannel")
    if any(k in lower for k in ("security", "audit", "alert", "device", "role", "rbac", "mfa", "সিকিউরিটি", "অডিট")):
        intents.add("security")
    if any(k in lower for k in ("draft", "create pr", "requisition", "ড্রাফট", "প্রস্তাব")):
        intents.add("draft_pr")

    if not intents:
        intents.add("overview")
    return intents


def _run_rbac_tools(
    db: Session,
    user: User,
    access: EffectiveAccess,
    prompt: str,
) -> tuple[list[dict[str, Any]], dict[str, Any], list[dict[str, Any]], list[dict[str, Any]]]:
    """Executes authorized PostgreSQL ERP tools and returns (tool_traces, context_data, citations, actions)."""
    cid = int(user.company_no)
    intents = _select_intents(prompt)
    tool_traces: list[dict[str, Any]] = []
    data: dict[str, Any] = {}
    citations: list[dict[str, Any]] = []
    actions: list[dict[str, Any]] = []

    def _check(perm_code: str, action: str = "VIEW") -> bool:
        return access.can(perm_code, action)

    # 1. Workspace Overview (always allowed for authenticated tenant member)
    if "overview" in intents:
        company = db.query(Company).filter(Company.company_no == cid, Company.is_active == 1).first()
        users_cnt = (
            db.query(func.count(User.user_no))
            .filter(User.company_no == cid, User.is_active == 1, User.role != "bot")
            .scalar()
            or 0
        )
        online_cnt = ws_manager.get_company_stats(cid)["online_users"]
        items_cnt = (
            db.query(func.count(MMItemInfo.item_no))
            .filter(MMItemInfo.company_no == cid, MMItemInfo.is_active == 1)
            .scalar()
            or 0
        )
        stores_cnt = (
            db.query(func.count(HRDeptInfo.dept_no))
            .filter(HRDeptInfo.company_no == cid, HRDeptInfo.is_active == 1)
            .scalar()
            or 0
        )
        pos_rev = (
            db.query(func.coalesce(func.sum(PosReceiptRecord.grand_total), 0))
            .filter(PosReceiptRecord.company_no == cid, PosReceiptRecord.is_active == 1)
            .scalar()
            or 0
        )
        open_rfqs = (
            db.query(func.count(VpRfq.rfq_no))
            .filter(VpRfq.company_no == cid, VpRfq.is_active == 1, VpRfq.status == "OPEN")
            .scalar()
            or 0
        )
        pending_matches = (
            db.query(func.count(AiInvoiceMatch.match_no))
            .filter(
                AiInvoiceMatch.company_no == cid,
                AiInvoiceMatch.is_active == 1,
                AiInvoiceMatch.approval_status == "PENDING",
            )
            .scalar()
            or 0
        )
        connected_connectors = (
            db.query(func.count(IntConnector.connector_no))
            .filter(IntConnector.company_no == cid, IntConnector.is_active == 1, IntConnector.is_connected == 1)
            .scalar()
            or 0
        )
        data["overview"] = {
            "company_name": company.company_name if company else "NovaERP",
            "active_users": int(users_cnt),
            "online_users": int(online_cnt),
            "catalog_items": int(items_cnt),
            "stores": int(stores_cnt),
            "pos_synced_revenue": round(float(pos_rev), 2),
            "open_rfqs": int(open_rfqs),
            "pending_invoice_matches": int(pending_matches),
            "connected_connectors": int(connected_connectors),
        }
        tool_traces.append(
            {
                "tool_name": "get_workspace_kpis",
                "permission_checked": "workspace.authenticated",
                "allowed": True,
                "summary": f"Loaded live tenant KPIs ({items_cnt} items, {open_rfqs} open RFQs, {connected_connectors} live connectors)",
                "records_count": 1,
            }
        )
        actions.append({"label": "Open Dashboard", "href": "/dashboard", "kind": "navigate"})

    # 2. Inventory & Material Management
    if "inventory" in intents or "draft_pr" in intents:
        allowed = _check("mm.all-setup", "VIEW")
        if allowed:
            items = (
                db.query(MMItemInfo)
                .filter(MMItemInfo.company_no == cid, MMItemInfo.is_active == 1)
                .order_by(MMItemInfo.item_no.desc())
                .limit(12)
                .all()
            )
            stores = (
                db.query(HRDeptInfo)
                .filter(HRDeptInfo.company_no == cid, HRDeptInfo.is_active == 1)
                .limit(8)
                .all()
            )
            reorder_items = [
                {
                    "code": it.ud_item_no,
                    "name": it.item_name or "Unnamed",
                    "reorder_level": it.reorder_level,
                    "price": float(it.price or 0),
                }
                for it in items
                if it.reorder_level is not None
            ]
            data["inventory"] = {
                "total_sampled": len(items),
                "stores_count": len(stores),
                "stores": [s.dept_name for s in stores],
                "items": [
                    {
                        "code": it.ud_item_no,
                        "name": it.item_name or "Unnamed",
                        "price": float(it.price or 0),
                        "mrp": float(it.mrp or 0),
                        "reorder_level": it.reorder_level,
                    }
                    for it in items[:6]
                ],
                "reorder_candidates": reorder_items[:5],
            }
            tool_traces.append(
                {
                    "tool_name": "query_material_catalog",
                    "permission_checked": "mm.all-setup:VIEW",
                    "allowed": True,
                    "summary": f"Queried {len(items)} catalog item(s) and {len(stores)} store(s)",
                    "records_count": len(items),
                }
            )
            citations.append({"source": "Material Management", "detail": f"{len(items)} items · {len(stores)} stores"})
            actions.append({"label": "Material Setup", "href": "/material-management/forms/setup/all-setup", "kind": "navigate"})
        else:
            tool_traces.append(
                {
                    "tool_name": "query_material_catalog",
                    "permission_checked": "mm.all-setup:VIEW",
                    "allowed": False,
                    "summary": "Blocked by RBAC — missing mm.all-setup:VIEW permission",
                    "records_count": 0,
                }
            )

    # 3. POS Sales & Offline Sync Telemetry
    if "pos" in intents:
        allowed = _check("sl.point-of-sales", "VIEW")
        if allowed:
            receipts = (
                db.query(PosReceiptRecord)
                .filter(PosReceiptRecord.company_no == cid, PosReceiptRecord.is_active == 1)
                .order_by(PosReceiptRecord.pos_receipt_no.desc())
                .limit(20)
                .all()
            )
            total_rev = sum(float(r.grand_total or 0) for r in receipts)
            offline_cnt = sum(1 for r in receipts if r.synced_from_offline == 1)
            data["pos"] = {
                "receipt_count": len(receipts),
                "total_revenue": round(total_rev, 2),
                "offline_synced_count": offline_cnt,
                "latest_receipts": [
                    {
                        "receipt_number": r.receipt_number,
                        "customer": r.customer_name or "Walk-in",
                        "total": float(r.grand_total or 0),
                        "channel": r.channel,
                        "offline_synced": bool(r.synced_from_offline),
                    }
                    for r in receipts[:5]
                ],
            }
            tool_traces.append(
                {
                    "tool_name": "query_pos_sales",
                    "permission_checked": "sl.point-of-sales:VIEW",
                    "allowed": True,
                    "summary": f"Analyzed {len(receipts)} synced POS receipt(s) totaling ${total_rev:,.2f}",
                    "records_count": len(receipts),
                }
            )
            citations.append({"source": "POS Ledger", "detail": f"{len(receipts)} receipts · {offline_cnt} offline-synced"})
            actions.append({"label": "Open Offline POS", "href": "/sales/forms/transaction/point-of-sales", "kind": "navigate"})
        else:
            tool_traces.append(
                {
                    "tool_name": "query_pos_sales",
                    "permission_checked": "sl.point-of-sales:VIEW",
                    "allowed": False,
                    "summary": "Blocked by RBAC — missing sl.point-of-sales:VIEW permission",
                    "records_count": 0,
                }
            )

    # 4. Procurement, AI 3-Way Match & Vendor Portal
    if "procurement" in intents or "draft_pr" in intents:
        allowed = _check("pr.invoice-entry", "VIEW") or _check("pr.purchase-order", "VIEW")
        if allowed:
            pos = (
                db.query(PrPurchaseOrder)
                .filter(PrPurchaseOrder.company_no == cid, PrPurchaseOrder.is_active == 1)
                .order_by(PrPurchaseOrder.po_no.desc())
                .limit(8)
                .all()
            )
            matches = (
                db.query(AiInvoiceMatch)
                .filter(AiInvoiceMatch.company_no == cid, AiInvoiceMatch.is_active == 1)
                .order_by(AiInvoiceMatch.match_no.desc())
                .limit(8)
                .all()
            )
            rfqs = (
                db.query(VpRfq)
                .filter(VpRfq.company_no == cid, VpRfq.is_active == 1)
                .order_by(VpRfq.rfq_no.desc())
                .limit(6)
                .all()
            )
            suppliers = (
                db.query(func.count(VpSupplier.supplier_no))
                .filter(VpSupplier.company_no == cid, VpSupplier.is_active == 1)
                .scalar()
                or 0
            )
            bids_cnt = (
                db.query(func.count(VpRfqBid.bid_no))
                .filter(VpRfqBid.company_no == cid, VpRfqBid.is_active == 1)
                .scalar()
                or 0
            )
            data["procurement"] = {
                "supplier_count": int(suppliers),
                "rfq_count": len(rfqs),
                "bid_count": int(bids_cnt),
                "po_count": len(pos),
                "invoice_matches": [
                    {
                        "invoice_number": m.invoice_number,
                        "supplier": m.supplier_name,
                        "extracted_total": float(m.extracted_total or 0),
                        "variance_amount": float(m.variance_amount or 0),
                        "match_status": m.match_status,
                        "approval_status": m.approval_status,
                    }
                    for m in matches[:5]
                ],
                "open_rfqs": [
                    {"rfq_code": r.rfq_code, "title": r.title, "status": r.status, "budget": float(r.estimated_budget or 0)}
                    for r in rfqs[:4]
                ],
            }
            tool_traces.append(
                {
                    "tool_name": "query_procurement_and_3way_match",
                    "permission_checked": "pr.invoice-entry:VIEW",
                    "allowed": True,
                    "summary": f"Loaded {len(pos)} POs, {len(matches)} AI 3-way matches, {len(rfqs)} RFQs & {bids_cnt} vendor bids",
                    "records_count": len(pos) + len(matches),
                }
            )
            citations.append({"source": "Procurement & AI 3-Way Match", "detail": f"{len(pos)} POs · {len(matches)} matches"})
            actions.append({"label": "AI Invoice 3-Way Match", "href": "/procurement/forms/transaction/invoice-entry", "kind": "navigate"})
            actions.append({"label": "Open Vendor Portal", "href": "/vendor-portal", "kind": "navigate"})
        else:
            tool_traces.append(
                {
                    "tool_name": "query_procurement_and_3way_match",
                    "permission_checked": "pr.invoice-entry:VIEW",
                    "allowed": False,
                    "summary": "Blocked by RBAC — missing pr.invoice-entry / pr.purchase-order permission",
                    "records_count": 0,
                }
            )

    # 5. Omnichannel Connectors (Payment / Courier / E-Commerce)
    if "omnichannel" in intents:
        allowed = (
            _check("int.integrations", "VIEW")
            or _check("pay.payments", "VIEW")
            or _check("ecom.ecommerce", "VIEW")
        )
        if allowed:
            connectors = (
                db.query(IntConnector)
                .filter(IntConnector.company_no == cid, IntConnector.is_active == 1)
                .order_by(IntConnector.category.asc(), IntConnector.connector_no.asc())
                .all()
            )
            txns = (
                db.query(IntSyncTransaction)
                .filter(IntSyncTransaction.company_no == cid, IntSyncTransaction.is_active == 1)
                .order_by(IntSyncTransaction.sync_txn_no.desc())
                .limit(10)
                .all()
            )
            data["omnichannel"] = {
                "connectors": [
                    {
                        "name": c.name,
                        "category": c.category,
                        "provider": c.provider,
                        "connected": bool(c.is_connected),
                        "health": c.health_status,
                        "synced": c.total_synced_count,
                    }
                    for c in connectors
                ],
                "recent_transactions": [
                    {
                        "ref": t.external_ref,
                        "provider": t.provider,
                        "category": t.category,
                        "amount": float(t.amount or 0),
                        "currency": t.currency_code,
                        "status": t.status,
                    }
                    for t in txns[:5]
                ],
            }
            tool_traces.append(
                {
                    "tool_name": "query_omnichannel_connectors",
                    "permission_checked": "pay.payments / ecom.ecommerce:VIEW",
                    "allowed": True,
                    "summary": f"Inspected {len(connectors)} connectors & {len(txns)} synced commerce/payment transactions",
                    "records_count": len(connectors),
                }
            )
            citations.append({"source": "Omnichannel Hub", "detail": f"{len(connectors)} connectors"})
            actions.append({"label": "Integrations Hub", "href": "/integrations", "kind": "navigate"})
        else:
            tool_traces.append(
                {
                    "tool_name": "query_omnichannel_connectors",
                    "permission_checked": "pay.payments / ecom.ecommerce:VIEW",
                    "allowed": False,
                    "summary": "Blocked by RBAC — missing Payments / E-Commerce VIEW permission",
                    "records_count": 0,
                }
            )

    # 6. Security & Audit Posture
    if "security" in intents:
        allowed = _check("uac.report.audit-security", "VIEW")
        my_devices = (
            db.query(func.count(UserTrustedDevice.device_no))
            .filter(
                UserTrustedDevice.user_id == user.user_no,
                UserTrustedDevice.is_active == 1,
                UserTrustedDevice.is_trusted == 1,
            )
            .scalar()
            or 0
        )
        open_alerts = 0
        if allowed:
            open_alerts = (
                db.query(func.count(SecSecurityEvent.event_no))
                .filter(
                    SecSecurityEvent.company_no == cid,
                    SecSecurityEvent.is_active == 1,
                    SecSecurityEvent.status != "RESOLVED",
                )
                .scalar()
                or 0
            )
        data["security"] = {
            "my_trusted_devices": int(my_devices),
            "roles": [r["role_code"] for r in access.roles],
            "is_superuser": access.is_superuser,
            "open_security_alerts": int(open_alerts) if allowed else None,
            "tenant_alerts_authorized": allowed,
        }
        tool_traces.append(
            {
                "tool_name": "query_security_posture",
                "permission_checked": "uac.report.audit-security:VIEW",
                "allowed": allowed,
                "summary": (
                    f"Loaded {open_alerts} open tenant alerts & {my_devices} personal trusted device(s)"
                    if allowed
                    else f"Loaded personal device summary ({my_devices}); tenant alerts restricted by RBAC"
                ),
                "records_count": int(my_devices),
            }
        )
        actions.append({"label": "Security Control", "href": "/user-access-control", "kind": "navigate"})

    return tool_traces, data, citations, actions


# ---------------------------------------------------------------------------
# LLM Provider Bridge (Optional) + Grounded Bilingual Agent Synthesizer
# ---------------------------------------------------------------------------


def _call_external_llm(
    *,
    prompt: str,
    context_data: dict[str, Any],
    tool_traces: list[dict[str, Any]],
    bengali: bool,
) -> tuple[str, str, str] | None:
    """Calls OpenAI / Gemini / OpenAI-compatible chat endpoint if AI_API_KEY is configured."""
    api_key = settings.AI_API_KEY.strip()
    if not api_key:
        return None

    provider = settings.AI_PROVIDER.strip().lower()
    if provider == "local":
        return None
    if provider == "auto":
        provider = "gemini" if api_key.startswith("AIza") else "openai"

    lang_instruction = (
        "Respond clearly in natural Bengali (বাংলা) while keeping technical ERP terms crisp."
        if bengali
        else "Respond concisely and professionally in English with bullet points and exact numbers."
    )
    system_prompt = (
        "You are Nova Copilot, an enterprise RBAC-aware ERP assistant inside NovaERP. "
        "Answer strictly using the verified live ERP tool data provided below. "
        "Never invent numbers not present in the context. If a tool was blocked by RBAC, state it clearly. "
        + lang_instruction
    )
    user_payload = (
        f"User Question: {prompt}\n\n"
        f"Tool Execution Audit:\n{json.dumps(tool_traces, default=str)}\n\n"
        f"Live Grounded ERP Context:\n{json.dumps(context_data, default=str)}"
    )

    try:
        if provider == "gemini":
            model = settings.AI_MODEL or "gemini-2.0-flash"
            url = (
                settings.AI_BASE_URL.strip()
                or f"https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent?key={api_key}"
            )
            resp = httpx.post(
                url,
                json={
                    "contents": [{"role": "user", "parts": [{"text": f"{system_prompt}\n\n{user_payload}"}]}],
                    "generationConfig": {"temperature": 0.2, "maxOutputTokens": 700},
                },
                timeout=settings.AI_TIMEOUT_SECONDS,
            )
            if resp.status_code == 200:
                body = resp.json()
                text = body["candidates"][0]["content"]["parts"][0]["text"].strip()
                if text:
                    return text, "gemini", model
        else:
            model = settings.AI_MODEL or "gpt-4o-mini"
            base = (settings.AI_BASE_URL.strip() or "https://api.openai.com/v1").rstrip("/")
            resp = httpx.post(
                f"{base}/chat/completions",
                headers={"Authorization": f"Bearer {api_key}", "Content-Type": "application/json"},
                json={
                    "model": model,
                    "temperature": 0.2,
                    "max_tokens": 700,
                    "messages": [
                        {"role": "system", "content": system_prompt},
                        {"role": "user", "content": user_payload},
                    ],
                },
                timeout=settings.AI_TIMEOUT_SECONDS,
            )
            if resp.status_code == 200:
                body = resp.json()
                text = body["choices"][0]["message"]["content"].strip()
                if text:
                    return text, "openai", model
    except Exception:
        return None
    return None


def _synthesize_local_reply(
    *,
    prompt: str,
    context_data: dict[str, Any],
    tool_traces: list[dict[str, Any]],
    bengali: bool,
) -> str:
    lines: list[str] = []
    blocked = [t for t in tool_traces if not t["allowed"]]

    if "overview" in context_data:
        ov = context_data["overview"]
        if bengali:
            lines.append(f"**{ov['company_name']} — লাইভ ERP সারসংক্ষেপ**")
            lines.append(f"• অ্যাক্টিভ টিম: **{ov['active_users']}** জন ({ov['online_users']} জন এখন অনলাইনে)")
            lines.append(f"• ইনভেন্টরি ক্যাটালগ: **{ov['catalog_items']}** টি আইটেম ও **{ov['stores']}** টি স্টোর")
            lines.append(f"• সিঙ্ক হওয়া POS রেভিনিউ: **${ov['pos_synced_revenue']:,.2f}**")
            lines.append(
                f"• প্রকিউরমেন্ট ও AI: **{ov['open_rfqs']}** টি ওপেন RFQ, **{ov['pending_invoice_matches']}** টি পেন্ডিং ৩-ওয়ে ইনভয়েস ম্যাচ"
            )
            lines.append(f"• অমনিচ্যানেল কানেক্টর: **{ov['connected_connectors']}** টি কানেক্টেড (Payment/Courier/E-Commerce)")
        else:
            lines.append(f"**{ov['company_name']} — Live ERP Intelligence Summary**")
            lines.append(f"• Team Presence: **{ov['active_users']}** active user(s) ({ov['online_users']} online now)")
            lines.append(f"• Inventory Catalog: **{ov['catalog_items']}** item(s) across **{ov['stores']}** store(s)")
            lines.append(f"• Synced POS Revenue: **${ov['pos_synced_revenue']:,.2f}**")
            lines.append(
                f"• Procurement & AI Match: **{ov['open_rfqs']}** open RFQ(s), **{ov['pending_invoice_matches']}** pending 3-way invoice match(es)"
            )
            lines.append(f"• Omnichannel Connectors: **{ov['connected_connectors']}** active connector(s)")

    if "inventory" in context_data:
        inv = context_data["inventory"]
        header = "**ইনভেন্টরি ও স্টোর বিশ্লেষণ**" if bengali else "**Inventory & Material Catalog**"
        lines.append(f"\n{header}")
        if not inv["items"]:
            lines.append(
                "• ক্যাটালগে এখনো কোনো আইটেম যোগ করা হয়নি — Material Management → All Setup থেকে যোগ করতে পারেন।"
                if bengali
                else "• No catalog items configured yet. Add items under Material Management → All Setup."
            )
        else:
            for it in inv["items"][:5]:
                reorder = f" · Reorder {it['reorder_level']}" if it["reorder_level"] is not None else ""
                lines.append(f"• `[{it['code']}]` {it['name']} — ${it['price']:,.2f}{reorder}")
        if "draft_pr" in _select_intents(prompt):
            lines.append(
                "\n**AI Purchase Requisition ড্রাফট সাজেশন:** রিঅর্ডার লেভেলযুক্ত আইটেমগুলোর জন্য Vendor Portal থেকে দ্রুত RFQ ইস্যু করুন।"
                if bengali
                else "\n**AI PR Draft Recommendation:** Convert reorder-tracked SKUs into an RFQ directly via the Vendor Portal."
            )

    if "pos" in context_data:
        pos = context_data["pos"]
        header = "**অফলাইন-ফার্স্ট POS সেলস রিপোর্ট**" if bengali else "**Offline-First POS Sales Telemetry**"
        lines.append(f"\n{header}")
        lines.append(
            f"• মোট সিঙ্কড রিসিপ্ট: **{pos['receipt_count']}** টি · মোট বিক্রি: **${pos['total_revenue']:,.2f}** (অফলাইন থেকে সিঙ্কড: {pos['offline_synced_count']} টি)"
            if bengali
            else f"• Synced Receipts: **{pos['receipt_count']}** · Total Sales: **${pos['total_revenue']:,.2f}** ({pos['offline_synced_count']} synced from offline queue)"
        )
        for rec in pos["latest_receipts"][:3]:
            tag = " [Offline Synced]" if rec["offline_synced"] else ""
            lines.append(f"  - `{rec['receipt_number']}` · {rec['customer']} · ${rec['total']:,.2f} ({rec['channel']}){tag}")

    if "procurement" in context_data:
        pr = context_data["procurement"]
        header = "**প্রকিউরমেন্ট, Vendor Portal ও AI 3-Way Match**" if bengali else "**Procurement, Vendor Portal & AI 3-Way Match**"
        lines.append(f"\n{header}")
        lines.append(
            f"• অনুমোদিত সাপ্লায়ার: **{pr['supplier_count']}** · RFQ: **{pr['rfq_count']}** · সাবমিটেড বিড: **{pr['bid_count']}** · PO: **{pr['po_count']}**"
            if bengali
            else f"• Approved Suppliers: **{pr['supplier_count']}** · RFQs: **{pr['rfq_count']}** · Vendor Bids: **{pr['bid_count']}** · POs: **{pr['po_count']}**"
        )
        for m in pr["invoice_matches"][:4]:
            lines.append(
                f"  - Invoice `{m['invoice_number']}` ({m['supplier'] or 'Vendor'}) — ${m['extracted_total']:,.2f} · Variance ${m['variance_amount']:+,.2f} · **{m['match_status']}** ({m['approval_status']})"
            )

    if "omnichannel" in context_data:
        omni = context_data["omnichannel"]
        connected = [c for c in omni["connectors"] if c["connected"]]
        header = "**অমনিচ্যানেল কানেক্টর (Payment / Courier / E-Commerce)**" if bengali else "**Omnichannel Connectors (Payment / Courier / E-Commerce)**"
        lines.append(f"\n{header}")
        lines.append(
            f"• মোট কানেক্টর: **{len(omni['connectors'])}** টি (সক্রিয়: **{len(connected)}** টি)"
            if bengali
            else f"• Configured Connectors: **{len(omni['connectors'])}** (**{len(connected)}** active)"
        )
        for c in omni["connectors"][:6]:
            state = "CONNECTED" if c["connected"] else "IDLE"
            lines.append(f"  - **{c['name']}** ({c['category']}) — {state} · {c['synced']} synced")

    if "security" in context_data:
        sec = context_data["security"]
        header = "**Zero-Trust সিকিউরিটি ও RBAC স্কোপ**" if bengali else "**Zero-Trust Security & RBAC Scope**"
        lines.append(f"\n{header}")
        roles_str = ", ".join(sec["roles"]) if sec["roles"] else ("SUPER_ADMIN" if sec["is_superuser"] else "Standard")
        lines.append(f"• Active Roles: `{roles_str}` · Trusted Devices: **{sec['my_trusted_devices']}**")
        if sec["tenant_alerts_authorized"]:
            lines.append(f"• Open Security Alerts: **{sec['open_security_alerts']}**")

    if blocked:
        names = ", ".join(f"`{b['permission_checked']}`" for b in blocked)
        lines.append(
            f"\n⚠️ **RBAC রেস্ট্রিকশন:** আপনার অ্যাকাউন্টে {names} পারমিশন না থাকায় সংশ্লিষ্ট ডেটা ফিল্টার করা হয়েছে।"
            if bengali
            else f"\n⚠️ **RBAC Guard:** Filtered restricted tool(s) because your role lacks {names}."
        )

    return "\n".join(lines).strip()


def run_copilot_turn(
    db: Session,
    user: User,
    *,
    prompt: str,
    session_no: int | None = None,
    language: str = "auto",
) -> dict[str, Any]:
    from app.modules.user_access_control.services.authorization import resolve_effective_access

    started = time.perf_counter()
    access = resolve_effective_access(db, user)
    bengali = _is_bengali(prompt, language)

    if session_no is not None:
        sess = (
            db.query(AiCopilotSession)
            .filter(
                AiCopilotSession.session_no == session_no,
                AiCopilotSession.company_no == user.company_no,
                AiCopilotSession.user_no == user.user_no,
                AiCopilotSession.is_active == 1,
            )
            .first()
        )
        if not sess:
            raise HTTPException(status_code=404, detail="Copilot session not found")
    else:
        status_info = get_ai_runtime_status()
        short_title = prompt.strip().splitlines()[0][:70] or "New Copilot Session"
        sess = AiCopilotSession(
            user_no=user.user_no,
            title=short_title,
            provider=status_info["provider"],
            model_name=status_info["model"],
            language_pref=language or "auto",
            last_message_at=_utcnow(),
            company_no=user.company_no,
            created_by=user.user_no,
        )
        db.add(sess)
        db.flush()

    rbac_scope = {
        "user_no": user.user_no,
        "is_superuser": access.is_superuser,
        "roles": [r["role_code"] for r in access.roles],
        "allowed_orgs": sorted(access.allowed_orgs),
        "allowed_branches": sorted(access.allowed_branches),
        "own_records_only": access.own_records_only,
    }

    user_msg = AiCopilotMessage(
        session_no=sess.session_no,
        role="user",
        content=prompt.strip(),
        rbac_scope_json=json.dumps(rbac_scope),
        company_no=user.company_no,
        created_by=user.user_no,
    )
    db.add(user_msg)
    db.flush()

    tool_traces, context_data, citations, actions = _run_rbac_tools(db, user, access, prompt)

    llm_res = _call_external_llm(
        prompt=prompt,
        context_data=context_data,
        tool_traces=tool_traces,
        bengali=bengali,
    )
    if llm_res:
        reply_text, used_provider, used_model = llm_res
    else:
        reply_text = _synthesize_local_reply(
            prompt=prompt,
            context_data=context_data,
            tool_traces=tool_traces,
            bengali=bengali,
        )
        used_provider = "local-agent"
        used_model = "nova-erp-agent-v3"

    elapsed_ms = int((time.perf_counter() - started) * 1000)

    assistant_msg = AiCopilotMessage(
        session_no=sess.session_no,
        role="assistant",
        content=reply_text,
        provider=used_provider,
        model_name=used_model,
        tool_calls_json=json.dumps(tool_traces),
        citations_json=json.dumps(citations),
        suggested_actions_json=json.dumps(actions),
        rbac_scope_json=json.dumps(rbac_scope),
        latency_ms=elapsed_ms,
        company_no=user.company_no,
        created_by=user.user_no,
    )
    db.add(assistant_msg)
    sess.provider = used_provider
    sess.model_name = used_model
    sess.last_message_at = _utcnow()
    db.commit()
    db.refresh(sess)
    db.refresh(user_msg)
    db.refresh(assistant_msg)

    return {
        "session": _serialize_session(db, sess),
        "user_message": _serialize_message(user_msg),
        "assistant_message": _serialize_message(assistant_msg),
        "ai_status": get_ai_runtime_status(),
    }


def generate_chat_copilot_reply(db: Session, user: User, prompt: str) -> str:
    """Stateless RBAC-aware copilot reply for Live Chat @nova mentions & DMs."""
    from app.modules.user_access_control.services.authorization import resolve_effective_access

    access = resolve_effective_access(db, user)
    bengali = _is_bengali(prompt, "auto")
    tool_traces, context_data, _citations, _actions = _run_rbac_tools(db, user, access, prompt)
    llm_res = _call_external_llm(
        prompt=prompt,
        context_data=context_data,
        tool_traces=tool_traces,
        bengali=bengali,
    )
    if llm_res:
        return llm_res[0]
    return _synthesize_local_reply(
        prompt=prompt,
        context_data=context_data,
        tool_traces=tool_traces,
        bengali=bengali,
    )
