import { ClipboardList } from "lucide-react";
import type { ErpModuleDefinition, ErpScreenItem } from "@/modules/shared/types";

const BASE = "/procurement";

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
    moduleKey: "procurement",
    group: "Forms",
    subGroup: "Setup",
    category: "setup",
    code,
    description,
    columns,
    actionLabel: "New Setup",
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
    moduleKey: "procurement",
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
    moduleKey: "procurement",
    group: "Reports",
    category: "reports",
    code,
    description,
    columns,
    actionLabel: "Run Report",
  };
}

export const PROCUREMENT_SETUP_ITEMS: ErpScreenItem[] = [
  setupItem(
    "committee-setup",
    "Committee Setup",
    "PR-SET-01",
    "Configure purchase committees, tender evaluation panels, member roles, and approval quorum rules.",
    ["Committee Code", "Committee Name", "Department", "Members", "Approval Limit", "Status"]
  ),
  setupItem(
    "supplier-item-supplier",
    "Supplier / Item Supplier",
    "PR-SET-02",
    "Manage approved vendor master profiles, contact details, tax IDs, and item-to-supplier mappings.",
    ["Supplier Code", "Supplier Name", "Mapped Items", "Payment Terms", "Rating", "Status"]
  ),
];

export const PROCUREMENT_TRANSACTION_ITEMS: ErpScreenItem[] = [
  transactionItem(
    "request-for-quotation",
    "Request for Quotation",
    "PR-TRN-01",
    "Issue formal RFQs to shortlisted suppliers against approved purchase requisitions.",
    ["RFQ No", "PR Ref", "Issued Date", "Closing Date", "Invited Vendors", "Status"],
    "Create RFQ"
  ),
  transactionItem(
    "price-proposal-against-quotation",
    "Price Proposal Against Quotation",
    "PR-TRN-02",
    "Capture vendor price bids, delivery lead times, discounts, and warranty terms per RFQ.",
    ["Proposal No", "RFQ Ref", "Supplier", "Quoted Total", "Lead Time", "Status"],
    "Record Proposal"
  ),
  transactionItem(
    "quotation-comparison",
    "Quotation Comparison",
    "PR-TRN-03",
    "Side-by-side comparative statement (CS) evaluating supplier bids for committee award selection.",
    ["CS No", "RFQ Ref", "Vendors Compared", "Lowest Bid", "Recommended Vendor", "Status"],
    "Build Comparison"
  ),
  transactionItem(
    "purchase-order",
    "Purchase Order",
    "PR-TRN-04",
    "Generate and manage formal supplier Purchase Orders linked to approved quotations or PRs.",
    ["PO No", "PO Date", "Supplier", "Items", "Total Amount", "Status"],
    "Create PO"
  ),
  transactionItem(
    "po-verify",
    "PO Verify",
    "PR-TRN-05",
    "Verify, countersign, or return draft Purchase Orders prior to official supplier dispatch.",
    ["PO No", "Supplier", "Prepared By", "PO Amount", "Submitted Date", "Status"],
    "Verify Pending"
  ),
  transactionItem(
    "invoice-entry",
    "Invoice Entry",
    "PR-TRN-06",
    "Record three-way matched supplier invoices against verified Purchase Orders and QA receipts.",
    ["Invoice No", "PO Ref", "Supplier", "Invoice Date", "Net Payable", "Status"],
    "New Invoice"
  ),
  transactionItem(
    "payment-refund",
    "Payment/Refund",
    "PR-TRN-07",
    "Process supplier payment vouchers, advance settlements, and vendor credit/refund adjustments.",
    ["Voucher No", "Type", "Supplier", "Invoice Ref", "Amount", "Status"],
    "New Payment"
  ),
  transactionItem(
    "payment-verify",
    "Payment Verify",
    "PR-TRN-08",
    "Authorize and audit queued supplier payment and refund vouchers before ledger disbursement.",
    ["Voucher No", "Supplier", "Payment Mode", "Amount", "Prepared By", "Status"],
    "Verify Pending"
  ),
];

export const PROCUREMENT_REPORT_ITEMS: ErpScreenItem[] = [
  reportItem(
    "purchase-order",
    "Purchase Order",
    "PR-RPT-01",
    "Printable register and summary of issued Purchase Orders filtered by supplier, date, and status.",
    ["PO No", "PO Date", "Supplier", "Delivery Due", "PO Total", "Status"]
  ),
  reportItem(
    "invoice-order",
    "Invoice Order",
    "PR-RPT-02",
    "Detailed report reconciling supplier invoices with Purchase Orders and received quantities.",
    ["Invoice No", "PO No", "Supplier", "Invoice Date", "Invoice Total", "Status"]
  ),
  reportItem(
    "po-pending-list",
    "PO Pending List",
    "PR-RPT-03",
    "Track open and partially received Purchase Orders awaiting supplier delivery or verification.",
    ["PO No", "Supplier", "Ordered Qty", "Received Qty", "Pending Qty", "Due Date"]
  ),
  reportItem(
    "supplier-ledger",
    "Supplier Ledger",
    "PR-RPT-04",
    "Chronological payable account statement showing supplier invoices, payments, refunds, and running balance.",
    ["Date", "Voucher / Ref", "Particulars", "Debit", "Credit", "Balance"]
  ),
  reportItem(
    "supplier-ledger-invoice",
    "Supplier Ledger (Invoice)",
    "PR-RPT-05",
    "Invoice-by-invoice aging and payment settlement statement per supplier account.",
    ["Invoice No", "Invoice Date", "Supplier", "Invoiced", "Paid", "Due Balance"]
  ),
  reportItem(
    "supplier-ledger-summary",
    "Supplier Ledger Summary",
    "PR-RPT-06",
    "Consolidated payable summary across all suppliers showing opening, billed, paid, and closing balances.",
    ["Supplier", "Opening Bal", "Total Invoiced", "Total Paid", "Refunds", "Closing Bal"]
  ),
];

export const PROCUREMENT_MODULE: ErpModuleDefinition = {
  key: "procurement",
  href: BASE,
  label: "Procurement",
  shortLabel: "Procurement",
  code: "PR",
  tagline: "RFQs, Purchase Orders & Vendor Ledgers",
  description:
    "Full procure-to-pay workflow covering committee & supplier setup, RFQ comparisons, PO verification, invoices, payments, and vendor ledgers.",
  badge: "16 Modules",
  icon: ClipboardList,
  accentWrap:
    "bg-amber-50 dark:bg-teal-500/15 border-amber-200/80 dark:border-teal-400/30 text-amber-600 dark:text-teal-300",
  shortcut: "G R",
  chordKey: "r",
  groups: [
    {
      key: "forms",
      label: "Forms",
      subGroups: [
        {
          key: "setup",
          label: "Setup",
          description: "Purchase committee definitions and supplier/item vendor master links",
          items: PROCUREMENT_SETUP_ITEMS,
        },
        {
          key: "transaction",
          label: "Transaction",
          description: "RFQs, price proposals, quotation comparison, PO lifecycle, invoicing & payments",
          items: PROCUREMENT_TRANSACTION_ITEMS,
        },
      ],
    },
    {
      key: "reports",
      label: "Reports",
      items: PROCUREMENT_REPORT_ITEMS,
    },
  ],
};
