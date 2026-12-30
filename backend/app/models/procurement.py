"""Procurement, Self-Service Vendor Portal & Goods Receipt SQLAlchemy ORM models."""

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
    func,
    text,
)

from app.core.database import Base
from app.models.base import StandardERPModelMixin


class VpSupplier(StandardERPModelMixin, Base):
    __tablename__ = "vp_suppliers"
    __table_args__ = (UniqueConstraint("company_no", "supplier_code", name="uq_vp_supplier_code"),)

    supplier_no = Column(Integer, primary_key=True, autoincrement=True, index=True)
    supplier_code = Column(String(30), nullable=False)
    supplier_name = Column(String(180), nullable=False)
    contact_person = Column(String(120), nullable=True)
    email = Column(String(180), nullable=True)
    phone = Column(String(40), nullable=True)
    tax_id = Column(String(60), nullable=True)
    address = Column(String(300), nullable=True)
    category = Column(String(80), nullable=True)
    payment_terms = Column(String(60), default="Net 30")
    rating = Column(Numeric(3, 2), default=4.50)
    portal_access_code = Column(String(64), nullable=True)
    portal_enabled = Column(SmallInteger, default=1, server_default=text("1"))
    status = Column(String(24), nullable=False, default="APPROVED")


class VpRfq(StandardERPModelMixin, Base):
    __tablename__ = "vp_rfqs"
    __table_args__ = (UniqueConstraint("company_no", "rfq_code", name="uq_vp_rfq_code"),)

    rfq_no = Column(Integer, primary_key=True, autoincrement=True, index=True)
    rfq_code = Column(String(40), nullable=False)
    title = Column(String(200), nullable=False)
    department_name = Column(String(120), nullable=True)
    description = Column(Text, nullable=True)
    items_json = Column(Text, nullable=False, default="[]")
    currency_code = Column(String(10), nullable=False, default="USD")
    estimated_budget = Column(Numeric(14, 2), default=0)
    closing_date = Column(TIMESTAMP, nullable=True)
    status = Column(String(24), nullable=False, default="OPEN")
    awarded_bid_no = Column(Integer, nullable=True)
    awarded_po_no = Column(Integer, nullable=True)


class VpRfqBid(StandardERPModelMixin, Base):
    __tablename__ = "vp_rfq_bids"

    bid_no = Column(Integer, primary_key=True, autoincrement=True, index=True)
    rfq_no = Column(
        Integer, ForeignKey("vp_rfqs.rfq_no", ondelete="CASCADE"), nullable=False, index=True
    )
    supplier_no = Column(
        Integer,
        ForeignKey("vp_suppliers.supplier_no", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    bid_code = Column(String(40), nullable=False)
    quoted_total = Column(Numeric(14, 2), nullable=False, default=0)
    tax_amount = Column(Numeric(14, 2), nullable=False, default=0)
    discount_amount = Column(Numeric(14, 2), nullable=False, default=0)
    delivery_lead_days = Column(Integer, nullable=False, default=7)
    warranty_terms = Column(String(120), nullable=True)
    validity_days = Column(Integer, default=30)
    items_json = Column(Text, nullable=False, default="[]")
    notes = Column(Text, nullable=True)
    ai_score = Column(Numeric(5, 2), nullable=True)
    status = Column(String(24), nullable=False, default="SUBMITTED")


class PrPurchaseOrder(StandardERPModelMixin, Base):
    __tablename__ = "pr_purchase_orders"
    __table_args__ = (UniqueConstraint("company_no", "po_code", name="uq_pr_po_code"),)

    po_no = Column(Integer, primary_key=True, autoincrement=True, index=True)
    po_code = Column(String(40), nullable=False)
    supplier_no = Column(
        Integer, ForeignKey("vp_suppliers.supplier_no", ondelete="SET NULL"), nullable=True
    )
    supplier_name = Column(String(180), nullable=False)
    rfq_no = Column(Integer, ForeignKey("vp_rfqs.rfq_no", ondelete="SET NULL"), nullable=True)
    currency_code = Column(String(10), nullable=False, default="USD")
    subtotal_amount = Column(Numeric(14, 2), nullable=False, default=0)
    tax_amount = Column(Numeric(14, 2), nullable=False, default=0)
    total_amount = Column(Numeric(14, 2), nullable=False, default=0)
    expected_delivery = Column(TIMESTAMP, nullable=True)
    status = Column(String(24), nullable=False, default="VERIFIED")
    notes = Column(Text, nullable=True)


class PrPoLine(StandardERPModelMixin, Base):
    __tablename__ = "pr_po_lines"

    po_line_no = Column(Integer, primary_key=True, autoincrement=True, index=True)
    po_no = Column(
        Integer,
        ForeignKey("pr_purchase_orders.po_no", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    item_code = Column(String(40), nullable=True)
    item_name = Column(String(200), nullable=False)
    uom_code = Column(String(20), default="PCS")
    ordered_qty = Column(Numeric(12, 3), nullable=False, default=0)
    unit_price = Column(Numeric(14, 2), nullable=False, default=0)
    line_total = Column(Numeric(14, 2), nullable=False, default=0)


class MmGoodsReceipt(StandardERPModelMixin, Base):
    __tablename__ = "mm_goods_receipts"
    __table_args__ = (UniqueConstraint("company_no", "grn_code", name="uq_mm_grn_code"),)

    grn_no = Column(Integer, primary_key=True, autoincrement=True, index=True)
    grn_code = Column(String(40), nullable=False)
    po_no = Column(
        Integer,
        ForeignKey("pr_purchase_orders.po_no", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    challan_no = Column(String(60), nullable=True)
    store_name = Column(String(140), default="Central Warehouse")
    qa_status = Column(String(24), nullable=False, default="PASSED")
    received_at = Column(
        TIMESTAMP, default=func.current_timestamp(), server_default=func.current_timestamp()
    )


class MmGrnLine(StandardERPModelMixin, Base):
    __tablename__ = "mm_grn_lines"

    grn_line_no = Column(Integer, primary_key=True, autoincrement=True, index=True)
    grn_no = Column(
        Integer,
        ForeignKey("mm_goods_receipts.grn_no", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    po_line_no = Column(
        Integer, ForeignKey("pr_po_lines.po_line_no", ondelete="SET NULL"), nullable=True
    )
    item_code = Column(String(40), nullable=True)
    item_name = Column(String(200), nullable=False)
    received_qty = Column(Numeric(12, 3), nullable=False, default=0)
    qa_passed_qty = Column(Numeric(12, 3), nullable=False, default=0)
    qa_rejected_qty = Column(Numeric(12, 3), nullable=False, default=0)
