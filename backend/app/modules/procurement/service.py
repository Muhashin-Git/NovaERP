from pydantic import BaseModel


class ProcurementOverview(BaseModel):
    module: str
    code: str
    setup_count: int
    transaction_count: int
    report_count: int
    status: str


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


def get_overview() -> ProcurementOverview:
    return ProcurementOverview(
        module="Procurement",
        code="PR",
        setup_count=len(PROCUREMENT_MENU["forms"]["setup"]),
        transaction_count=len(PROCUREMENT_MENU["forms"]["transaction"]),
        report_count=len(PROCUREMENT_MENU["reports"]),
        status="ready",
    )
