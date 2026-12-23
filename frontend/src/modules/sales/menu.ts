import { TrendingUp } from "lucide-react";
import type { ErpModuleDefinition, ErpScreenItem } from "@/modules/shared/types";

const BASE = "/sales";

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
    moduleKey: "sales",
    group: "Forms",
    subGroup: "Transaction",
    category: "transaction",
    code,
    description,
    columns,
    actionLabel,
  };
}

export const SALES_SETUP_ITEMS: ErpScreenItem[] = [];

export const SALES_TRANSACTION_ITEMS: ErpScreenItem[] = [
  transactionItem(
    "point-of-sales",
    "Point Of Sales",
    "SL-TRN-01",
    "Modern POS retail checkout terminal, split payments & cash drawer.",
    ["Receipt No", "Customer", "Channel", "Items", "Total", "Status"],
    "Open POS"
  ),
];

export const SALES_REPORT_ITEMS: ErpScreenItem[] = [];

export const SALES_MODULE: ErpModuleDefinition = {
  key: "sales",
  href: BASE,
  label: "Sales",
  shortLabel: "Sales",
  code: "SL",
  tagline: "Omnichannel POS, B2B Orders & Revenue Velocity",
  description:
    "Omnichannel sales operations covering sales setup, Point Of Sales checkout transactions, B2B orders, and sales reports.",
  badge: "1 Module",
  icon: TrendingUp,
  accentWrap:
    "bg-sky-50 dark:bg-teal-500/15 border-sky-200/80 dark:border-teal-400/30 text-sky-600 dark:text-teal-300",
  shortcut: "G L",
  chordKey: "l",
  groups: [
    {
      key: "forms",
      label: "Forms",
      subGroups: [
        {
          key: "setup",
          label: "Setup",
          description: "Sales master configurations, pricing rules, counters & tax profiles",
          items: SALES_SETUP_ITEMS,
        },
        {
          key: "transaction",
          label: "Transaction",
          description: "Point Of Sales checkout terminal, retail & B2B sales transactions",
          items: SALES_TRANSACTION_ITEMS,
        },
      ],
    },
    {
      key: "reports",
      label: "Reports",
      items: SALES_REPORT_ITEMS,
    },
  ],
};
