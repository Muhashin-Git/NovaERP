"""Offline-First Point of Sales (POS) SQLAlchemy ORM models."""

from sqlalchemy import (
    Column,
    Integer,
    Numeric,
    SmallInteger,
    String,
    Text,
    TIMESTAMP,
    UniqueConstraint,
    func,
    text,
)

from app.core.database import Base
from app.models.base import StandardERPModelMixin


class PosShift(StandardERPModelMixin, Base):
    __tablename__ = "pos_shifts"
    __table_args__ = (UniqueConstraint("company_no", "client_shift_id", name="uq_pos_client_shift"),)

    shift_no = Column(Integer, primary_key=True, autoincrement=True, index=True)
    client_shift_id = Column(String(80), nullable=False)
    terminal_id = Column(String(40), nullable=False)
    branch_name = Column(String(150), nullable=False)
    cashier_name = Column(String(120), nullable=False)
    opening_float = Column(Numeric(14, 2), nullable=False, default=0)
    closing_counted = Column(Numeric(14, 2), nullable=True)
    status = Column(String(20), nullable=False, default="OPEN")
    opened_at = Column(
        TIMESTAMP, default=func.current_timestamp(), server_default=func.current_timestamp()
    )
    closed_at = Column(TIMESTAMP, nullable=True)
    events_json = Column(Text, nullable=False, default="[]")


class PosReceiptRecord(StandardERPModelMixin, Base):
    __tablename__ = "pos_receipts"
    __table_args__ = (
        UniqueConstraint("company_no", "client_receipt_id", name="uq_pos_client_receipt"),
    )

    pos_receipt_no = Column(Integer, primary_key=True, autoincrement=True, index=True)
    client_receipt_id = Column(String(80), nullable=False)
    receipt_number = Column(String(60), nullable=False)
    client_shift_id = Column(String(80), nullable=True)
    branch_id = Column(String(40), nullable=True)
    branch_name = Column(String(150), nullable=True)
    cashier_name = Column(String(120), nullable=True)
    customer_name = Column(String(150), nullable=True)
    channel = Column(String(32), default="IN_STORE")
    subtotal = Column(Numeric(14, 2), nullable=False, default=0)
    discount_total = Column(Numeric(14, 2), nullable=False, default=0)
    tax_total = Column(Numeric(14, 2), nullable=False, default=0)
    delivery_fee = Column(Numeric(14, 2), nullable=False, default=0)
    grand_total = Column(Numeric(14, 2), nullable=False, default=0)
    paid_total = Column(Numeric(14, 2), nullable=False, default=0)
    change_due = Column(Numeric(14, 2), nullable=False, default=0)
    status = Column(String(24), nullable=False, default="PAID")
    synced_from_offline = Column(SmallInteger, nullable=False, default=0, server_default=text("0"))
    items_json = Column(Text, nullable=False, default="[]")
    tenders_json = Column(Text, nullable=False, default="[]")
    refunds_json = Column(Text, nullable=False, default="[]")
    fulfillment_json = Column(Text, nullable=True)
    issued_at = Column(
        TIMESTAMP, default=func.current_timestamp(), server_default=func.current_timestamp()
    )
    synced_at = Column(
        TIMESTAMP, default=func.current_timestamp(), server_default=func.current_timestamp()
    )
