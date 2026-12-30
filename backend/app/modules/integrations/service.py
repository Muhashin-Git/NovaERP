"""Omnichannel Connectors (Payment / Courier / E-Commerce) & HMAC Webhook Engine service."""

from __future__ import annotations

import hashlib
import hmac
import json
import secrets
import time
from typing import Any

import httpx
from fastapi import HTTPException
from sqlalchemy.orm import Session

from app.core.utils import safe_json_loads, utcnow
from app.models.auth import User
from app.models.integrations import IntConnector, IntSyncTransaction, IntWebhook, IntWebhookDelivery
from app.modules.integrations.schemas import (
    ConnectorUpdatePayload,
    WebhookCreatePayload,
    WebhookTestPayload,
)
from app.modules.user_access_control.services.audit import record_audit

SUPPORTED_WEBHOOK_EVENTS = [
    "pos.sale.completed",
    "order.synced",
    "payment.settled",
    "courier.dispatched",
    "invoice.matched",
    "rfq.awarded",
    "stock.low",
]

_DEFAULT_CONNECTORS = [
    ("pay-sslcommerz", "SSLCommerz Gateway", "PAYMENT", "sslcommerz", "sandbox", "https://sandbox.sslcommerz.com/gwprocess/v4/api.php", 1, "HEALTHY", 48, {"store_id": "novaerp_live_bd", "currency": "BDT", "settlement_cycle": "T+1"}),
    ("pay-bkash", "bKash Tokenized Checkout", "PAYMENT", "bkash", "sandbox", "https://tokenized.sandbox.bka.sh/v1.2.0-beta", 1, "HEALTHY", 132, {"merchant_no": "01700-NOVA01", "currency": "BDT", "instant_payout": True}),
    ("pay-nagad", "Nagad Merchant API", "PAYMENT", "nagad", "sandbox", "https://api.mynagad.com/api/dfs", 0, "IDLE", 0, {"merchant_id": "", "currency": "BDT"}),
    ("pay-stripe", "Stripe Global Payments", "PAYMENT", "stripe", "sandbox", "https://api.stripe.com/v1", 1, "HEALTHY", 29, {"account_region": "US/Global", "currency": "USD", "webhooks_v2": True}),
    ("ecom-shopify", "Shopify Plus Storefront", "ECOMMERCE", "shopify", "production", "https://novaerp-store.myshopify.com/admin/api/2025-01", 1, "HEALTHY", 86, {"shop_domain": "novaerp-store.myshopify.com", "sync_inventory": True, "auto_fulfill": False}),
    ("ecom-woocommerce", "WooCommerce REST Sync", "ECOMMERCE", "woocommerce", "sandbox", "https://shop.novaerp.com/wp-json/wc/v3", 0, "IDLE", 0, {"store_url": "https://shop.novaerp.com", "sync_inventory": True}),
    ("cur-pathao", "Pathao Courier Hermes", "COURIER", "pathao", "sandbox", "https://api-hermes.pathao.com/aladdin/api/v1", 1, "HEALTHY", 64, {"hub": "Dhaka North Hub", "cod_enabled": True}),
    ("cur-steadfast", "Steadfast Courier Packzy", "COURIER", "steadfast", "sandbox", "https://portal.packzy.com/api/v1", 1, "HEALTHY", 41, {"cod_enabled": True, "auto_label": True}),
    ("cur-redx", "RedX Logistics OpenAPI", "COURIER", "redx", "sandbox", "https://openapi.redx.com.bd/v1.0.0-beta", 0, "IDLE", 0, {"pickup_store": "Central Hub"}),
]


def ensure_integrations_seed(db: Session, company_no: int, actor_user_no: int = 1) -> None:
    cid = int(company_no)
    existing = (
        db.query(IntConnector)
        .filter(IntConnector.company_no == cid, IntConnector.is_active == 1)
        .first()
    )
    if existing:
        return

    by_provider: dict[str, IntConnector] = {}
    for key, name, cat, prov, env, url, connected, health, count, cfg in _DEFAULT_CONNECTORS:
        c = IntConnector(
            connector_key=key,
            name=name,
            category=cat,
            provider=prov,
            environment=env,
            endpoint_url=url,
            config_json=json.dumps(cfg),
            is_connected=connected,
            health_status=health,
            last_sync_at=utcnow() if connected else None,
            total_synced_count=count,
            company_no=cid,
            created_by=actor_user_no,
        )
        db.add(c)
        db.flush()
        by_provider[prov] = c

    seed_txns = [
        ("PAYMENT", "bkash", "BKX-2026-99412", "Ayesha Rahman", "bKash Checkout", 18450.00, "BDT", "SETTLED", None),
        ("PAYMENT", "sslcommerz", "SSL-2026-77301", "Mehedi Hasan", "SSLCommerz Visa", 42600.00, "BDT", "SETTLED", None),
        ("PAYMENT", "stripe", "pi_3NovaERP9182", "Global Retail Co.", "Stripe Card", 1290.00, "USD", "SETTLED", None),
        ("ECOMMERCE", "shopify", "SHP-10482", "Farhana Islam", "Shopify Webstore", 24800.00, "BDT", "FULFILLING", "PTH-889012"),
        ("ECOMMERCE", "shopify", "SHP-10483", "Tanvir Ahmed", "Shopify Mobile", 9650.00, "BDT", "PAID", "STF-441098"),
        ("COURIER", "pathao", "PTH-889012", "Farhana Islam", "Pathao Next-Day", 24800.00, "BDT", "IN_TRANSIT", "PTH-889012"),
        ("COURIER", "steadfast", "STF-441098", "Tanvir Ahmed", "Steadfast COD", 9650.00, "BDT", "DELIVERED", "STF-441098"),
    ]
    for cat, prov, ref, party, label, amt, curr, st, track in seed_txns:
        db.add(
            IntSyncTransaction(
                connector_no=by_provider[prov].connector_no if prov in by_provider else None,
                category=cat,
                provider=prov,
                external_ref=ref,
                customer_or_party=party,
                channel_label=label,
                amount=amt,
                currency_code=curr,
                status=st,
                tracking_code=track,
                metadata_json=json.dumps({"seeded": True}),
                company_no=cid,
                created_by=actor_user_no,
            )
        )
    db.commit()


def sign_webhook_payload(secret: str, body_str: str) -> str:
    digest = hmac.new(secret.encode("utf-8"), body_str.encode("utf-8"), hashlib.sha256).hexdigest()
    return f"sha256={digest}"


def dispatch_webhook_event(
    db: Session,
    *,
    company_no: int,
    event_type: str,
    payload: dict[str, Any],
    actor_user_no: int = 1,
    webhook_no_filter: int | None = None,
    allow_live_http: bool = False,
) -> list[dict[str, Any]]:
    cid = int(company_no)
    q = db.query(IntWebhook).filter(
        IntWebhook.company_no == cid,
        IntWebhook.is_active == 1,
        IntWebhook.is_enabled == 1,
    )
    if webhook_no_filter is not None:
        q = q.filter(IntWebhook.webhook_no == webhook_no_filter)
    hooks = q.all()

    results: list[dict[str, Any]] = []
    envelope = {
        "event": event_type,
        "timestamp": utcnow().isoformat() + "Z",
        "company_no": cid,
        "data": payload,
    }
    body_str = json.dumps(envelope, default=str)

    for hook in hooks:
        subscribed = safe_json_loads(hook.events_json, [])
        if webhook_no_filter is None and subscribed and "*" not in subscribed and event_type not in subscribed:
            continue

        sig = sign_webhook_payload(hook.signing_secret, body_str)
        started = time.perf_counter()
        http_status = 200
        delivery_status = "SIMULATED"
        resp_text = "Queued & signed with HMAC-SHA256 (sandbox simulation mode)"

        if allow_live_http and hook.target_url.startswith(("http://", "https://")) and "example.com" not in hook.target_url:
            try:
                r = httpx.post(
                    hook.target_url,
                    content=body_str,
                    headers={
                        "Content-Type": "application/json",
                        "X-NovaERP-Event": event_type,
                        "X-NovaERP-Signature": sig,
                    },
                    timeout=4,
                )
                http_status = r.status_code
                delivery_status = "DELIVERED" if 200 <= r.status_code < 300 else "FAILED"
                resp_text = (r.text or "")[:500]
            except Exception as exc:
                http_status = 0
                delivery_status = "FAILED"
                resp_text = f"Network error: {str(exc)[:240]}"

        latency_ms = max(1, int((time.perf_counter() - started) * 1000))
        delivery = IntWebhookDelivery(
            webhook_no=hook.webhook_no,
            event_type=event_type,
            payload_json=body_str,
            signature_header=sig,
            http_status=http_status,
            response_body=resp_text,
            delivery_status=delivery_status,
            latency_ms=latency_ms,
            company_no=cid,
            created_by=actor_user_no,
        )
        db.add(delivery)
        hook.last_status_code = http_status
        hook.last_triggered_at = utcnow()
        if delivery_status == "FAILED":
            hook.failure_count = int(hook.failure_count or 0) + 1
        db.flush()

        results.append(
            {
                "delivery_no": delivery.delivery_no,
                "webhook_no": hook.webhook_no,
                "webhook_name": hook.name,
                "event_type": event_type,
                "signature_header": sig,
                "http_status": http_status,
                "delivery_status": delivery_status,
                "latency_ms": latency_ms,
                "response_body": resp_text,
                "created_at": delivery.created_at,
            }
        )

    db.commit()
    return results


def _serialize_connector(c: IntConnector) -> dict[str, Any]:
    return {
        "connector_no": c.connector_no,
        "connector_key": c.connector_key,
        "name": c.name,
        "category": c.category,
        "provider": c.provider,
        "environment": c.environment,
        "endpoint_url": c.endpoint_url,
        "config": safe_json_loads(c.config_json, {}),
        "is_connected": bool(c.is_connected),
        "health_status": c.health_status,
        "last_sync_at": c.last_sync_at,
        "total_synced_count": int(c.total_synced_count or 0),
    }


def _serialize_transaction(t: IntSyncTransaction, include_connector: bool = False) -> dict[str, Any]:
    data: dict[str, Any] = {
        "sync_txn_no": t.sync_txn_no,
        "category": t.category,
        "provider": t.provider,
        "external_ref": t.external_ref,
        "customer_or_party": t.customer_or_party,
        "channel_label": t.channel_label,
        "amount": float(t.amount or 0),
        "currency_code": t.currency_code,
        "status": t.status,
        "tracking_code": t.tracking_code,
        "created_at": t.created_at,
    }
    if include_connector:
        data["connector_no"] = t.connector_no
    return data


def get_overview(db: Session, current_user: User) -> dict[str, Any]:
    cid = int(current_user.company_no)
    ensure_integrations_seed(db, cid, current_user.user_no)
    connectors = (
        db.query(IntConnector)
        .filter(IntConnector.company_no == cid, IntConnector.is_active == 1)
        .order_by(IntConnector.category.asc(), IntConnector.connector_no.asc())
        .all()
    )
    webhooks = (
        db.query(IntWebhook)
        .filter(IntWebhook.company_no == cid, IntWebhook.is_active == 1)
        .order_by(IntWebhook.webhook_no.desc())
        .all()
    )
    deliveries = (
        db.query(IntWebhookDelivery)
        .filter(IntWebhookDelivery.company_no == cid, IntWebhookDelivery.is_active == 1)
        .order_by(IntWebhookDelivery.delivery_no.desc())
        .limit(20)
        .all()
    )
    txns = (
        db.query(IntSyncTransaction)
        .filter(IntSyncTransaction.company_no == cid, IntSyncTransaction.is_active == 1)
        .order_by(IntSyncTransaction.sync_txn_no.desc())
        .limit(30)
        .all()
    )
    return {
        "kpis": {
            "total_connectors": len(connectors),
            "connected_connectors": sum(1 for c in connectors if c.is_connected == 1),
            "active_webhooks": sum(1 for w in webhooks if w.is_enabled == 1),
            "total_synced_events": sum(int(c.total_synced_count or 0) for c in connectors),
        },
        "supported_events": SUPPORTED_WEBHOOK_EVENTS,
        "connectors": [_serialize_connector(c) for c in connectors],
        "webhooks": [
            {
                "webhook_no": w.webhook_no,
                "name": w.name,
                "target_url": w.target_url,
                "signing_secret_preview": f"{w.signing_secret[:8]}••••••••",
                "events": safe_json_loads(w.events_json, []),
                "is_enabled": bool(w.is_enabled),
                "last_status_code": w.last_status_code,
                "last_triggered_at": w.last_triggered_at,
                "failure_count": int(w.failure_count or 0),
            }
            for w in webhooks
        ],
        "deliveries": [
            {
                "delivery_no": d.delivery_no,
                "webhook_no": d.webhook_no,
                "event_type": d.event_type,
                "signature_header": d.signature_header,
                "http_status": d.http_status,
                "delivery_status": d.delivery_status,
                "latency_ms": d.latency_ms,
                "response_body": d.response_body,
                "created_at": d.created_at,
            }
            for d in deliveries
        ],
        "transactions": [_serialize_transaction(t, include_connector=True) for t in txns],
    }


def list_transactions(db: Session, current_user: User, category: str | None = None) -> list[dict[str, Any]]:
    cid = int(current_user.company_no)
    ensure_integrations_seed(db, cid, current_user.user_no)
    q = db.query(IntSyncTransaction).filter(
        IntSyncTransaction.company_no == cid,
        IntSyncTransaction.is_active == 1,
    )
    if category:
        q = q.filter(IntSyncTransaction.category == category.upper())
    rows = q.order_by(IntSyncTransaction.sync_txn_no.desc()).limit(50).all()
    return [_serialize_transaction(t) for t in rows]


def update_connector(
    db: Session,
    connector_no: int,
    payload: ConnectorUpdatePayload,
    current_user: User,
) -> dict[str, Any]:
    cid = int(current_user.company_no)
    c = (
        db.query(IntConnector)
        .filter(
            IntConnector.connector_no == connector_no,
            IntConnector.company_no == cid,
            IntConnector.is_active == 1,
        )
        .first()
    )
    if not c:
        raise HTTPException(status_code=404, detail="Connector not found")

    c.is_connected = 1 if payload.is_connected else 0
    c.environment = payload.environment
    if payload.endpoint_url is not None:
        c.endpoint_url = payload.endpoint_url.strip()
    existing_cfg = safe_json_loads(c.config_json, {})
    existing_cfg.update(payload.config)
    c.config_json = json.dumps(existing_cfg)
    c.health_status = "HEALTHY" if payload.is_connected else "IDLE"
    if payload.is_connected:
        c.last_sync_at = utcnow()
    c.updated_by = current_user.user_no

    record_audit(
        db,
        actor=current_user,
        company_no=cid,
        module_code="INT",
        action="CONNECTOR_UPDATE",
        resource="int_connectors",
        record_id=str(c.connector_no),
        outcome="SUCCESS",
        after={"connector_key": c.connector_key, "is_connected": bool(c.is_connected), "environment": c.environment},
    )
    db.commit()
    db.refresh(c)
    return _serialize_connector(c)


def trigger_connector_sync(db: Session, connector_no: int, current_user: User) -> dict[str, Any]:
    cid = int(current_user.company_no)
    c = (
        db.query(IntConnector)
        .filter(
            IntConnector.connector_no == connector_no,
            IntConnector.company_no == cid,
            IntConnector.is_active == 1,
        )
        .first()
    )
    if not c:
        raise HTTPException(status_code=404, detail="Connector not found")

    now = utcnow()
    c.is_connected = 1
    c.health_status = "HEALTHY"
    c.last_sync_at = now
    c.total_synced_count = int(c.total_synced_count or 0) + 1
    c.updated_by = current_user.user_no

    stamp = now.strftime("%H%M%S")
    prefix = c.provider[:3].upper()
    ref = f"{prefix}-{now.strftime('%Y%m%d')}-{stamp}"
    currency = "USD" if c.provider == "stripe" else "BDT"
    amount = 420.00 if currency == "USD" else 14850.00
    txn_status = "SETTLED" if c.category == "PAYMENT" else ("DISPATCHED" if c.category == "COURIER" else "PAID")
    event_type = "payment.settled" if c.category == "PAYMENT" else ("courier.dispatched" if c.category == "COURIER" else "order.synced")

    txn = IntSyncTransaction(
        connector_no=c.connector_no,
        category=c.category,
        provider=c.provider,
        external_ref=ref,
        customer_or_party=f"{c.name} Live Sync",
        channel_label=c.name,
        amount=amount,
        currency_code=currency,
        status=txn_status,
        tracking_code=ref if c.category == "COURIER" else None,
        metadata_json=json.dumps({"environment": c.environment, "triggered_by": current_user.email}),
        company_no=cid,
        created_by=current_user.user_no,
    )
    db.add(txn)
    db.commit()
    db.refresh(c)
    db.refresh(txn)

    deliveries = dispatch_webhook_event(
        db,
        company_no=cid,
        event_type=event_type,
        payload={
            "connector": c.connector_key,
            "provider": c.provider,
            "external_ref": ref,
            "amount": amount,
            "currency": currency,
            "status": txn_status,
        },
        actor_user_no=current_user.user_no,
    )

    return {
        "connector": _serialize_connector(c),
        "synced_transaction": {
            "sync_txn_no": txn.sync_txn_no,
            "external_ref": txn.external_ref,
            "category": txn.category,
            "provider": txn.provider,
            "amount": float(txn.amount or 0),
            "currency_code": txn.currency_code,
            "status": txn.status,
            "created_at": txn.created_at,
        },
        "webhooks_dispatched": len(deliveries),
    }


def create_webhook(
    db: Session,
    payload: WebhookCreatePayload,
    current_user: User,
) -> dict[str, Any]:
    cid = int(current_user.company_no)
    secret = f"whsec_{secrets.token_hex(20)}"
    hook = IntWebhook(
        name=payload.name.strip(),
        target_url=payload.target_url.strip(),
        signing_secret=secret,
        events_json=json.dumps(payload.events),
        is_enabled=1 if payload.is_enabled else 0,
        company_no=cid,
        created_by=current_user.user_no,
    )
    db.add(hook)
    db.commit()
    db.refresh(hook)
    return {
        "webhook_no": hook.webhook_no,
        "name": hook.name,
        "target_url": hook.target_url,
        "signing_secret": secret,
        "signing_secret_preview": f"{secret[:8]}••••••••",
        "events": payload.events,
        "is_enabled": bool(hook.is_enabled),
    }


def test_webhook(
    db: Session,
    webhook_no: int,
    payload: WebhookTestPayload,
    current_user: User,
) -> dict[str, Any]:
    cid = int(current_user.company_no)
    hook = (
        db.query(IntWebhook)
        .filter(
            IntWebhook.webhook_no == webhook_no,
            IntWebhook.company_no == cid,
            IntWebhook.is_active == 1,
        )
        .first()
    )
    if not hook:
        raise HTTPException(status_code=404, detail="Webhook not found")

    deliveries = dispatch_webhook_event(
        db,
        company_no=cid,
        event_type=payload.event_type,
        payload={"test": True, "triggered_by": current_user.email, "message": "NovaERP HMAC webhook verification ping"},
        actor_user_no=current_user.user_no,
        webhook_no_filter=webhook_no,
        allow_live_http=payload.live_http,
    )
    return {"deliveries": deliveries}


def delete_webhook(db: Session, webhook_no: int, current_user: User) -> dict[str, Any]:
    cid = int(current_user.company_no)
    hook = (
        db.query(IntWebhook)
        .filter(
            IntWebhook.webhook_no == webhook_no,
            IntWebhook.company_no == cid,
            IntWebhook.is_active == 1,
        )
        .first()
    )
    if not hook:
        raise HTTPException(status_code=404, detail="Webhook not found")
    hook.is_active = 0
    hook.updated_by = current_user.user_no
    db.commit()
    return {"deleted": True, "webhook_no": webhook_no}
