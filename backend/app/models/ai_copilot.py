"""AI Copilot & Invoice OCR 3-Way Match SQLAlchemy ORM models."""

from sqlalchemy import (
    Column,
    ForeignKey,
    Integer,
    Numeric,
    String,
    Text,
    TIMESTAMP,
    func,
)

from app.core.database import Base
from app.models.base import StandardERPModelMixin


class AiCopilotSession(StandardERPModelMixin, Base):
    __tablename__ = "ai_copilot_sessions"

    session_no = Column(Integer, primary_key=True, autoincrement=True, index=True)
    user_no = Column(
        Integer, ForeignKey("app_users.user_no", ondelete="CASCADE"), nullable=False, index=True
    )
    title = Column(String(200), nullable=False, default="New Copilot Session")
    provider = Column(String(40), nullable=False, default="local-agent")
    model_name = Column(String(80), nullable=False, default="nova-erp-agent-v3")
    language_pref = Column(String(16), nullable=False, default="auto")
    last_message_at = Column(
        TIMESTAMP, default=func.current_timestamp(), server_default=func.current_timestamp()
    )


class AiCopilotMessage(StandardERPModelMixin, Base):
    __tablename__ = "ai_copilot_messages"

    message_no = Column(Integer, primary_key=True, autoincrement=True, index=True)
    session_no = Column(
        Integer,
        ForeignKey("ai_copilot_sessions.session_no", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    role = Column(String(20), nullable=False)
    content = Column(Text, nullable=False)
    provider = Column(String(40), nullable=True)
    model_name = Column(String(80), nullable=True)
    tool_calls_json = Column(Text, nullable=True)
    citations_json = Column(Text, nullable=True)
    suggested_actions_json = Column(Text, nullable=True)
    rbac_scope_json = Column(Text, nullable=True)
    latency_ms = Column(Integer, nullable=True)


class AiInvoiceMatch(StandardERPModelMixin, Base):
    __tablename__ = "ai_invoice_matches"

    match_no = Column(Integer, primary_key=True, autoincrement=True, index=True)
    invoice_number = Column(String(80), nullable=False)
    po_no = Column(
        Integer, ForeignKey("pr_purchase_orders.po_no", ondelete="SET NULL"), nullable=True
    )
    grn_no = Column(
        Integer, ForeignKey("mm_goods_receipts.grn_no", ondelete="SET NULL"), nullable=True
    )
    supplier_no = Column(
        Integer, ForeignKey("vp_suppliers.supplier_no", ondelete="SET NULL"), nullable=True
    )
    supplier_name = Column(String(180), nullable=True)
    invoice_date = Column(String(40), nullable=True)
    currency_code = Column(String(10), nullable=False, default="USD")
    extracted_subtotal = Column(Numeric(14, 2), nullable=False, default=0)
    extracted_tax = Column(Numeric(14, 2), nullable=False, default=0)
    extracted_total = Column(Numeric(14, 2), nullable=False, default=0)
    po_total = Column(Numeric(14, 2), nullable=False, default=0)
    grn_total = Column(Numeric(14, 2), nullable=False, default=0)
    variance_amount = Column(Numeric(14, 2), nullable=False, default=0)
    variance_percent = Column(Numeric(6, 2), nullable=False, default=0)
    ocr_confidence = Column(Numeric(5, 2), nullable=False, default=0)
    ocr_engine = Column(String(40), nullable=False, default="smart-parser")
    source_filename = Column(String(255), nullable=True)
    match_status = Column(String(32), nullable=False, default="NEEDS_REVIEW")
    approval_status = Column(String(24), nullable=False, default="PENDING")
    approved_by = Column(Integer, nullable=True)
    approved_at = Column(TIMESTAMP, nullable=True)
    discrepancies_json = Column(Text, nullable=False, default="[]")
    line_comparison_json = Column(Text, nullable=False, default="[]")
    raw_ocr_text = Column(Text, nullable=True)
    notes = Column(Text, nullable=True)
