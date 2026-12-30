from sqlalchemy import func
from sqlalchemy.orm import Session

from app.models.ai_copilot import AiInvoiceMatch
from app.models.procurement import PrPurchaseOrder, VpRfq, VpSupplier
from app.modules.procurement.schemas import ProcurementOverview


PROCUREMENT_MENU = {
    "forms": {
        "setup": [
            "committee-setup",
            "supplier-item-supplier",
        ],
        "transaction": [
            "request-for-quotation",
            "price-proposal-against-quotation",
            "quotation-comparison",
            "purchase-order",
            "po-verify",
            "invoice-entry",
            "payment-refund",
            "payment-verify",
        ],
    },
    "reports": [
        "purchase-order",
        "invoice-order",
        "po-pending-list",
        "supplier-ledger",
        "supplier-ledger-invoice",
        "supplier-ledger-summary",
    ],
}


def get_overview(db: Session | None = None, company_no: int | None = None) -> ProcurementOverview:
    supplier_count = 0
    open_rfq_count = 0
    purchase_order_count = 0
    pending_invoice_matches = 0

    if db is not None and company_no is not None:
        cid = int(company_no)
        supplier_count = int(
            db.query(func.count(VpSupplier.supplier_no))
            .filter(VpSupplier.company_no == cid, VpSupplier.is_active == 1)
            .scalar()
            or 0
        )
        open_rfq_count = int(
            db.query(func.count(VpRfq.rfq_no))
            .filter(VpRfq.company_no == cid, VpRfq.is_active == 1, VpRfq.status == "OPEN")
            .scalar()
            or 0
        )
        purchase_order_count = int(
            db.query(func.count(PrPurchaseOrder.po_no))
            .filter(PrPurchaseOrder.company_no == cid, PrPurchaseOrder.is_active == 1)
            .scalar()
            or 0
        )
        pending_invoice_matches = int(
            db.query(func.count(AiInvoiceMatch.match_no))
            .filter(
                AiInvoiceMatch.company_no == cid,
                AiInvoiceMatch.is_active == 1,
                AiInvoiceMatch.approval_status == "PENDING",
            )
            .scalar()
            or 0
        )

    return ProcurementOverview(
        module="Procurement",
        code="PR",
        setup_count=len(PROCUREMENT_MENU["forms"]["setup"]),
        transaction_count=len(PROCUREMENT_MENU["forms"]["transaction"]),
        report_count=len(PROCUREMENT_MENU["reports"]),
        supplier_count=supplier_count,
        open_rfq_count=open_rfq_count,
        purchase_order_count=purchase_order_count,
        pending_invoice_matches=pending_invoice_matches,
        status="ready",
    )
