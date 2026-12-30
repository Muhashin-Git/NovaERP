"""Omnichannel Connectors & HMAC Webhook Engine SQLAlchemy ORM models."""

from sqlalchemy import (
    Column,
    ForeignKey,
    Integer,
    Numeric,
    SmallInteger,
    String,
    Text,
    TIMESTAMP,
    UniqueConstraint,
    text,
)

from app.core.database import Base
from app.models.base import StandardERPModelMixin


class IntConnector(StandardERPModelMixin, Base):
    __tablename__ = "int_connectors"
    __table_args__ = (UniqueConstraint("company_no", "connector_key", name="uq_int_connector_key"),)

    connector_no = Column(Integer, primary_key=True, autoincrement=True, index=True)
    connector_key = Column(String(60), nullable=False)
    name = Column(String(120), nullable=False)
    category = Column(String(32), nullable=False)
    provider = Column(String(60), nullable=False)
    environment = Column(String(20), nullable=False, default="sandbox")
    endpoint_url = Column(String(300), nullable=True)
    config_json = Column(Text, nullable=False, default="{}")
    is_connected = Column(SmallInteger, nullable=False, default=0, server_default=text("0"))
    health_status = Column(String(24), nullable=False, default="IDLE")
    last_sync_at = Column(TIMESTAMP, nullable=True)
    total_synced_count = Column(Integer, nullable=False, default=0)


class IntWebhook(StandardERPModelMixin, Base):
    __tablename__ = "int_webhooks"

    webhook_no = Column(Integer, primary_key=True, autoincrement=True, index=True)
    name = Column(String(120), nullable=False)
    target_url = Column(String(400), nullable=False)
    signing_secret = Column(String(128), nullable=False)
    events_json = Column(Text, nullable=False, default="[]")
    is_enabled = Column(SmallInteger, nullable=False, default=1, server_default=text("1"))
    last_status_code = Column(Integer, nullable=True)
    last_triggered_at = Column(TIMESTAMP, nullable=True)
    failure_count = Column(Integer, nullable=False, default=0)


class IntWebhookDelivery(StandardERPModelMixin, Base):
    __tablename__ = "int_webhook_deliveries"

    delivery_no = Column(Integer, primary_key=True, autoincrement=True, index=True)
    webhook_no = Column(
        Integer,
        ForeignKey("int_webhooks.webhook_no", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    event_type = Column(String(64), nullable=False)
    payload_json = Column(Text, nullable=False)
    signature_header = Column(String(128), nullable=True)
    http_status = Column(Integer, nullable=True)
    response_body = Column(Text, nullable=True)
    delivery_status = Column(String(24), nullable=False, default="DELIVERED")
    latency_ms = Column(Integer, default=0)


class IntSyncTransaction(StandardERPModelMixin, Base):
    __tablename__ = "int_sync_transactions"

    sync_txn_no = Column(Integer, primary_key=True, autoincrement=True, index=True)
    connector_no = Column(
        Integer, ForeignKey("int_connectors.connector_no", ondelete="SET NULL"), nullable=True
    )
    category = Column(String(32), nullable=False)
    provider = Column(String(60), nullable=False)
    external_ref = Column(String(100), nullable=False)
    customer_or_party = Column(String(180), nullable=True)
    channel_label = Column(String(80), nullable=True)
    amount = Column(Numeric(14, 2), nullable=False, default=0)
    currency_code = Column(String(10), nullable=False, default="BDT")
    status = Column(String(32), nullable=False, default="COMPLETED")
    tracking_code = Column(String(80), nullable=True)
    metadata_json = Column(Text, nullable=False, default="{}")
