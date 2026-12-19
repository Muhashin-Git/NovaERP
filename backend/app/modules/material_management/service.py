from pydantic import BaseModel


class MaterialManagementOverview(BaseModel):
    module: str
    code: str
    setup_count: int
    transaction_count: int
    report_count: int
    status: str


MATERIAL_MANAGEMENT_MENU = {
    "forms": {
        "setup": [
            "opening-balance",
            "all-setup",
            "uom-conversion",
            "store-setup",
            "employee-level-setup",
            "item-reorder",
            "audit-schedule",
        ],
        "transaction": [
            "purchase-requisition",
            "goods-received-from-supplier",
            "quality-assurance",
            "external-return",
            "internal-requisition",
            "requisition-verify",
            "issue-by-store",
            "consumption",
            "stock-audit",
            "reconciliation",
            "stock-transaction",
            "stock-summary",
            "stock-department-summary",
            "expirable-item-list",
            "stock-adjustment",
        ],
    },
    "reports": [
        "issue-report",
        "opening-balance",
        "qa-pending-list",
        "department-wise-stock-summary",
        "internal-requisition-report",
        "issue-receive",
        "item-consumption-with-price",
        "item-stock-and-stock-value",
        "goods-received-report",
        "issue-receive-pending",
        "purchase-requisition-report",
        "material-receive-report",
        "stock-audit-variance-current-price",
        "stock-audit-variance-avg-price",
    ],
}


def get_overview() -> MaterialManagementOverview:
    return MaterialManagementOverview(
        module="Material Management",
        code="MM",
        setup_count=len(MATERIAL_MANAGEMENT_MENU["forms"]["setup"]),
        transaction_count=len(MATERIAL_MANAGEMENT_MENU["forms"]["transaction"]),
        report_count=len(MATERIAL_MANAGEMENT_MENU["reports"]),
        status="ready",
    )
