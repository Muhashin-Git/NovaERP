import { Boxes } from "lucide-react";
import type { ErpModuleDefinition, ErpScreenItem } from "@/modules/shared/types";

const BASE = "/material-management";

function setupItem(
  slug: string,
  label: string,
  code: string,
  description: string,
  columns: string[]
): ErpScreenItem {
  return {
    slug,
    label,
    href: `${BASE}/forms/setup/${slug}`,
    moduleKey: "material-management",
    group: "Forms",
    subGroup: "Setup",
    category: "setup",
    code,
    description,
    columns,
    actionLabel: "New Record",
  };
}

function transactionItem(
  slug: string,
  label: string,
  code: string,
  description: string,
  columns: string[],
  actionLabel = "New Entry"
): ErpScreenItem {
  return {
    slug,
    label,
    href: `${BASE}/forms/transaction/${slug}`,
    moduleKey: "material-management",
    group: "Forms",
    subGroup: "Transaction",
    category: "transaction",
    code,
    description,
    columns,
    actionLabel,
  };
}

function reportItem(
  slug: string,
  label: string,
  code: string,
  description: string,
  columns: string[]
): ErpScreenItem {
  return {
    slug,
    label,
    href: `${BASE}/reports/${slug}`,
    moduleKey: "material-management",
    group: "Reports",
    category: "reports",
    code,
    description,
    columns,
    actionLabel: "Run Report",
  };
}

export const MATERIAL_MANAGEMENT_SETUP_ITEMS: ErpScreenItem[] = [
  setupItem(
    "opening-balance",
    "Opening Balance",
    "MM-SET-01",
    "Configure initial item quantities, unit costs, batch dates, and store opening stock balances.",
    ["Store", "Item Code & Name", "UoM", "Opening Qty", "Unit Cost", "Status"]
  ),
  setupItem(
    "all-setup",
    "All Setup",
    "MM-SET-02",
    "Centralized 5-tab master setup for Item Info, UoM Setup, Group Setup, Item Type Setup, and Return Type Setup.",
    ["Item Code", "Item Name", "Group", "Item Type", "UoM", "Status"]
  ),
  setupItem(
    "uom-conversion",
    "UoM Conversion",
    "MM-SET-03",
    "Define unit-of-measure conversion factors between purchasing, storage, and issuing units.",
    ["Item / Global", "From UoM", "To UoM", "Conversion Factor", "Rounding", "Status"]
  ),
  setupItem(
    "store-setup",
    "Store Setup",
    "MM-SET-04",
    "Manage central warehouses, sub-stores, pharmacy/department stores, and storage bin hierarchies.",
    ["Store Code", "Store Name", "Store Type", "Department", "Manager", "Status"]
  ),
  setupItem(
    "employee-level-setup",
    "Employee Level Setup",
    "MM-SET-05",
    "Configure employee authorization tiers, store access rights, and requisition approval limits.",
    ["Employee", "Department", "Approval Level", "Assigned Store", "Max Limit", "Status"]
  ),
  setupItem(
    "item-reorder",
    "Item Reorder",
    "MM-SET-06",
    "Set minimum stock, reorder point, safety stock, and maximum holding thresholds per store.",
    ["Store", "Item", "Min Qty", "Reorder Level", "Max Qty", "Status"]
  ),
  setupItem(
    "audit-schedule",
    "Audit Schedule",
    "MM-SET-07",
    "Plan periodic, cycle-count, and annual physical stock audit schedules across stores.",
    ["Schedule Code", "Store", "Audit Frequency", "Next Audit Date", "Lead Auditor", "Status"]
  ),
];

export const MATERIAL_MANAGEMENT_TRANSACTION_ITEMS: ErpScreenItem[] = [
  transactionItem(
    "purchase-requisition",
    "Purchase Requisition (PR)",
    "MM-TRN-01",
    "Create and submit formal material purchase requisitions for procurement processing.",
    ["PR No", "Request Date", "Store / Dept", "Items", "Requested By", "Status"],
    "Create PR"
  ),
  transactionItem(
    "goods-received-from-supplier",
    "Goods Received From Supplier (Stock not updated)",
    "MM-TRN-02",
    "Record incoming supplier deliveries pending Quality Assurance inspection before stock posting.",
    ["GRN No", "PO Ref", "Supplier", "Challan No", "Received Date", "Status"],
    "Receive Goods"
  ),
  transactionItem(
    "quality-assurance",
    "Quality Assurance (QA) (Stock updated)",
    "MM-TRN-03",
    "Inspect received supplier goods, approve passed quantities, and post verified stock into ledger.",
    ["QA No", "GRN Ref", "Supplier", "Passed / Rejected", "Inspected Date", "Status"],
    "Record QA"
  ),
  transactionItem(
    "external-return",
    "External Return",
    "MM-TRN-04",
    "Process supplier returns for damaged, expired, or QA-rejected material consignments.",
    ["Return No", "Supplier", "GRN / QA Ref", "Return Qty", "Return Date", "Status"],
    "New Return"
  ),
  transactionItem(
    "internal-requisition",
    "Internal Requisition",
    "MM-TRN-05",
    "Submit inter-department or sub-store material requests to the central issuing store.",
    ["Req No", "From Dept", "Target Store", "Line Items", "Required Date", "Status"],
    "New Requisition"
  ),
  transactionItem(
    "requisition-verify",
    "Requisition Verify (Internal)",
    "MM-TRN-06",
    "Review, approve, adjust, or reject pending internal department material requisitions.",
    ["Req No", "Department", "Requested Qty", "Approved Qty", "Verifier", "Status"],
    "Verify Pending"
  ),
  transactionItem(
    "issue-by-store",
    "Issue by Store",
    "MM-TRN-07",
    "Dispatch verified material requisitions from store stock with batch and FIFO/FEFO tracking.",
    ["Issue No", "Req Ref", "Issuing Store", "Receiving Dept", "Issue Date", "Status"],
    "Issue Stock"
  ),
  transactionItem(
    "consumption",
    "Consumption",
    "MM-TRN-08",
    "Record direct departmental material usage and operational consumption entries.",
    ["Consumption No", "Department", "Store", "Total Items", "Date", "Status"],
    "Log Consumption"
  ),
  transactionItem(
    "stock-audit",
    "Stock Audit",
    "MM-TRN-09",
    "Capture physical stock counts against scheduled audits and flag quantity discrepancies.",
    ["Audit No", "Store", "Schedule Ref", "Counted Items", "Variance Count", "Status"],
    "Start Audit"
  ),
  transactionItem(
    "reconciliation",
    "Reconciliation",
    "MM-TRN-10",
    "Reconcile physical audit variances with book stock balances and generate adjustment entries.",
    ["Recon No", "Audit Ref", "Store", "Variance Qty", "Variance Value", "Status"],
    "Reconcile"
  ),
  transactionItem(
    "stock-transaction",
    "Stock Transaction",
    "MM-TRN-11",
    "Inspect full chronological stock movement ledger across receipts, issues, returns, and adjustments.",
    ["Txn ID", "Date", "Store", "Item", "Type (In/Out)", "Balance"]
  ),
  transactionItem(
    "stock-summary",
    "Stock Summary",
    "MM-TRN-12",
    "Consolidated real-time view of on-hand, reserved, and available item balances across stores.",
    ["Item Code", "Item Name", "Store", "On Hand", "Reserved", "Available"]
  ),
  transactionItem(
    "stock-department-summary",
    "Stock Department Summary",
    "MM-TRN-13",
    "Monitor stock holdings and consumption distribution grouped by operational department.",
    ["Department", "Total SKUs", "Issued Qty", "Consumed Qty", "Closing Stock", "Value"]
  ),
  transactionItem(
    "expirable-item-list",
    "Expirable Item List",
    "MM-TRN-14",
    "Track batch expiry dates, near-expiry alerts, and FEFO priority stock items.",
    ["Item Name", "Batch / Lot", "Store", "Expiry Date", "Remaining Qty", "Alert"]
  ),
  transactionItem(
    "stock-adjustment",
    "Stock Adjustment",
    "MM-TRN-15",
    "Post authorized stock increases, write-offs, breakage, and opening/audit corrections.",
    ["Adj No", "Store", "Adjustment Type", "Reason", "Date", "Status"],
    "New Adjustment"
  ),
];

export const MATERIAL_MANAGEMENT_REPORT_ITEMS: ErpScreenItem[] = [
  reportItem(
    "issue-report",
    "Issue Report",
    "MM-RPT-01",
    "Detailed report of store-to-department material issues by date range, store, and item.",
    ["Issue No", "Issue Date", "Store", "Department", "Item", "Issued Qty"]
  ),
  reportItem(
    "opening-balance",
    "Opening Balance",
    "MM-RPT-02",
    "Summary and itemized statement of opening stock quantities and valuation by store.",
    ["Store", "Item Code", "Item Name", "Opening Qty", "Unit Rate", "Total Value"]
  ),
  reportItem(
    "qa-pending-list",
    "QA Pending List",
    "MM-RPT-03",
    "List of supplier goods receipts awaiting Quality Assurance clearance and stock posting.",
    ["GRN No", "Received Date", "Supplier", "PO No", "Pending Items", "Aging"]
  ),
  reportItem(
    "department-wise-stock-summary",
    "Department Wise Stock Summary",
    "MM-RPT-04",
    "Departmental breakdown of opening, received, consumed, and closing stock balances.",
    ["Department", "Opening", "Received", "Consumed", "Closing Qty", "Stock Value"]
  ),
  reportItem(
    "internal-requisition-report",
    "Internal Requisition Report",
    "MM-RPT-05",
    "Status and fulfillment report of internal material requisitions across departments.",
    ["Req No", "Req Date", "Department", "Requested", "Approved", "Fulfillment"]
  ),
  reportItem(
    "issue-receive",
    "Issue Receive",
    "MM-RPT-06",
    "Cross-check report matching store issue dispatches against departmental receipt acknowledgments.",
    ["Issue No", "From Store", "To Dept", "Issued Qty", "Received Qty", "Status"]
  ),
  reportItem(
    "item-consumption-with-price",
    "Item Consumption With Price",
    "MM-RPT-07",
    "Costed consumption report detailing item quantities, unit rates, and total expenditure.",
    ["Item", "Department", "UoM", "Consumed Qty", "Unit Price", "Total Cost"]
  ),
  reportItem(
    "item-stock-and-stock-value",
    "Item Stock and Stock Value",
    "MM-RPT-08",
    "Comprehensive stock valuation report showing current balances and weighted/current inventory value.",
    ["Item Code", "Item Name", "Store", "Stock Qty", "Unit Value", "Total Value"]
  ),
  reportItem(
    "goods-received-report",
    "Goods Received Report",
    "MM-RPT-09",
    "Audit log of supplier goods received notes (GRN) with challan, PO reference, and QA status.",
    ["GRN No", "Date", "Supplier", "PO Ref", "Received Qty", "QA Status"]
  ),
  reportItem(
    "issue-receive-pending",
    "Issue Receive Pending",
    "MM-RPT-10",
    "Outstanding store issues that have not yet been acknowledged as received by the destination.",
    ["Issue No", "Issue Date", "Store", "Target Dept", "Pending Qty", "Days Open"]
  ),
  reportItem(
    "purchase-requisition-report",
    "Purchase Requisition Report",
    "MM-RPT-11",
    "Track PR lifecycle from submission through approval and PO conversion.",
    ["PR No", "Date", "Store", "Items", "Est. Value", "PO Status"]
  ),
  reportItem(
    "material-receive-report",
    "Material Receive Report",
    "MM-RPT-12",
    "Final QA-cleared material receipts posted into store stock ledgers.",
    ["MRR No", "QA Ref", "Supplier", "Store", "Accepted Qty", "Total Value"]
  ),
  reportItem(
    "stock-audit-variance-current-price",
    "Stock Audit Variance (Current Price)",
    "MM-RPT-13",
    "Physical vs. book stock audit variance valued using latest current item prices.",
    ["Item", "Book Qty", "Physical Qty", "Variance Qty", "Current Price", "Variance Value"]
  ),
  reportItem(
    "stock-audit-variance-avg-price",
    "Stock Audit Variance (AVG Price)",
    "MM-RPT-14",
    "Physical vs. book stock audit variance valued using weighted average item cost.",
    ["Item", "Book Qty", "Physical Qty", "Variance Qty", "AVG Price", "Variance Value"]
  ),
];

export const MATERIAL_MANAGEMENT_MODULE: ErpModuleDefinition = {
  key: "material-management",
  href: BASE,
  label: "Material Management",
  shortLabel: "Materials",
  code: "MM",
  tagline: "Stores, QA Stock Control & Audits",
  description:
    "End-to-end store setup, purchase & internal requisitions, GRN/QA stock posting, consumption, audits, and valuation reports.",
  badge: "36 Modules",
  icon: Boxes,
  accentWrap:
    "bg-indigo-50 dark:bg-emerald-500/15 border-indigo-200/80 dark:border-emerald-400/30 text-indigo-600 dark:text-emerald-300",
  shortcut: "G T",
  chordKey: "t",
  groups: [
    {
      key: "forms",
      label: "Forms",
      subGroups: [
        {
          key: "setup",
          label: "Setup",
          description: "Master configurations, stores, UoM rules, reorder points & audit schedules",
          items: MATERIAL_MANAGEMENT_SETUP_ITEMS,
        },
        {
          key: "transaction",
          label: "Transaction",
          description: "Daily requisitions, GRN, QA stock posting, store issues, consumption & audits",
          items: MATERIAL_MANAGEMENT_TRANSACTION_ITEMS,
        },
      ],
    },
    {
      key: "reports",
      label: "Reports",
      items: MATERIAL_MANAGEMENT_REPORT_ITEMS,
    },
  ],
};
