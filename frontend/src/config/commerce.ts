import { CreditCard, LucideIcon, ShoppingBag, TrendingUp } from "lucide-react";
import type { CommerceModuleKey } from "@/types";

export interface CommerceRow {
  id: string;
  primary: string;
  secondary: string;
  channel: string;
  metric: string;
  status: string;
  tone: "emerald" | "amber" | "indigo" | "rose";
  updated: string;
}

export interface CommerceModuleConfig {
  id: CommerceModuleKey;
  href: string;
  label: string;
  title: string;
  tagline: string;
  headline: string;
  subtitle: string;
  badge: string;
  shortBadge: string;
  quickSummary: string;
  metricLabel: string;
  metricValue: string;
  delta: string;
  icon: LucideIcon;
  accentWrap: string;
  barGradient: string;
  chartTitle: string;
  chartDelta: string;
  chartBars: number[];
  highlights: Array<{ label: string; value: string; status?: "ok" | "live" }>;
  kpis: Array<{ label: string; value: string; sub: string; delta: string }>;
  columns: [string, string, string, string, string];
  statuses: string[];
  rows: CommerceRow[];
  healthItems: Array<{ label: string; value: string }>;
}

export const COMMERCE_MODULES: CommerceModuleConfig[] = [
  {
    id: "sales",
    href: "/sales",
    label: "Sales",
    title: "Sales & Omnichannel Orders",
    tagline: "Omnichannel POS & B2B Pipeline",
    headline: "Track retail POS, wholesale quotes, and order velocity live.",
    subtitle: "Monitor retail POS checkouts, B2B invoices, order conversion, and daily revenue velocity.",
    badge: "POS & B2B Live",
    shortBadge: "24 POS",
    quickSummary: "POS & B2B · +18.4% velocity",
    metricLabel: "Order Conversion",
    metricValue: "34.6%",
    delta: "+6.2% this month",
    icon: TrendingUp,
    accentWrap:
      "bg-sky-50 dark:bg-teal-500/15 border-sky-200/80 dark:border-teal-400/30 text-sky-600 dark:text-teal-300",
    barGradient: "from-sky-500 to-indigo-500 dark:from-teal-400 dark:to-emerald-400",
    chartTitle: "Omnichannel Sales Momentum",
    chartDelta: "+18.4% vs last wk",
    chartBars: [42, 54, 61, 59, 75, 82, 89, 95],
    highlights: [
      { label: "POS Terminals", value: "24 Active", status: "live" },
      { label: "Invoicing Engine", value: "Instant", status: "ok" },
      { label: "Margin Analytics", value: "Real-time", status: "ok" },
    ],
    kpis: [
      { label: "Daily Gross Sales", value: "$48,920", sub: "POS + B2B + Web", delta: "+18.4%" },
      { label: "Orders Processed", value: "642", sub: "24 POS terminals active", delta: "+9.1%" },
      { label: "Avg. Order Value", value: "$76.20", sub: "Across all channels", delta: "+4.3%" },
      { label: "Order Conversion", value: "34.6%", sub: "Quote-to-paid ratio", delta: "High" },
    ],
    columns: ["Order & Customer", "Channel", "Total", "Stage", "Time"],
    statuses: ["ALL", "Completed", "Processing", "Invoiced"],
    rows: [
      {
        id: "ORD-4821",
        primary: "Apex Retail Group Ltd.",
        secondary: "ORD-4821 · 18 line items",
        channel: "B2B Wholesale",
        metric: "$6,450.00",
        status: "Completed",
        tone: "emerald",
        updated: "Just now",
      },
      {
        id: "ORD-4820",
        primary: "Flagship Counter #04",
        secondary: "ORD-4820 · Walk-in POS",
        channel: "Retail POS",
        metric: "$284.50",
        status: "Completed",
        tone: "emerald",
        updated: "5m ago",
      },
      {
        id: "ORD-4819",
        primary: "Metro Mart Express",
        secondary: "ORD-4819 · 9 line items",
        channel: "B2B Wholesale",
        metric: "$3,120.00",
        status: "Invoiced",
        tone: "indigo",
        updated: "22m ago",
      },
      {
        id: "ORD-4818",
        primary: "Storefront Web Checkout",
        secondary: "ORD-4818 · 3 line items",
        channel: "E-Commerce",
        metric: "$168.00",
        status: "Processing",
        tone: "amber",
        updated: "41m ago",
      },
    ],
    healthItems: [
      { label: "POS Terminals Synced", value: "24 Active" },
      { label: "Instant Tax & VAT Rules", value: "Enforced" },
      { label: "B2B Credit Limits", value: "Monitored" },
    ],
  },
  {
    id: "payments",
    href: "/payments",
    label: "Payments",
    title: "Payments & Settlement Ledger",
    tagline: "Instant Settlement & Ledger",
    headline: "Unified cards, wallets, and bank transfers with auto-reconciliation.",
    subtitle: "Unified card, mobile wallet, and bank transfer reconciliation with cryptographic audit trails.",
    badge: "99.99% Uptime",
    shortBadge: "99.99%",
    quickSummary: "Card · Wallet · Bank rails",
    metricLabel: "Gateway Uptime",
    metricValue: "99.99%",
    delta: "Zero-lag ledger",
    icon: CreditCard,
    accentWrap:
      "bg-emerald-50 dark:bg-emerald-500/15 border-emerald-200/80 dark:border-emerald-400/30 text-emerald-600 dark:text-emerald-300",
    barGradient: "from-emerald-500 to-teal-400 dark:from-emerald-400 dark:to-cyan-300",
    chartTitle: "Settlement Volume Trend",
    chartDelta: "Zero-lag ledger",
    chartBars: [70, 74, 79, 86, 84, 91, 94, 98],
    highlights: [
      { label: "Payment Rails", value: "Card · Bank · Wallet", status: "live" },
      { label: "Settlement Sync", value: "Automated", status: "ok" },
      { label: "Audit Trail", value: "SHA-256 Verified", status: "ok" },
    ],
    kpis: [
      { label: "Settled Today", value: "$44,180", sub: "Net after gateway fees", delta: "99.99%" },
      { label: "Pending Payouts", value: "$4,740", sub: "Scheduled T+0 batch", delta: "On Track" },
      { label: "Success Rate", value: "99.4%", sub: "Card · Wallet · Bank", delta: "+0.6%" },
      { label: "Disputes / Holds", value: "0", sub: "Zero-trust fraud guard", delta: "Clean" },
    ],
    columns: ["Transaction & Reference", "Rail", "Amount", "Status", "Settled"],
    statuses: ["ALL", "Settled", "Authorized", "Pending"],
    rows: [
      {
        id: "PAY-99104",
        primary: "Visa Corporate •••• 4821",
        secondary: "PAY-99104 · ORD-4821",
        channel: "Card Gateway",
        metric: "$6,450.00",
        status: "Settled",
        tone: "emerald",
        updated: "3m ago",
      },
      {
        id: "PAY-99103",
        primary: "Instant Mobile Wallet",
        secondary: "PAY-99103 · ORD-4820",
        channel: "Digital Wallet",
        metric: "$284.50",
        status: "Settled",
        tone: "emerald",
        updated: "6m ago",
      },
      {
        id: "PAY-99102",
        primary: "SWIFT / ACH Direct Transfer",
        secondary: "PAY-99102 · ORD-4819",
        channel: "Bank Rail",
        metric: "$3,120.00",
        status: "Pending",
        tone: "amber",
        updated: "24m ago",
      },
      {
        id: "PAY-99101",
        primary: "Mastercard Online •••• 9012",
        secondary: "PAY-99101 · ORD-4818",
        channel: "Web Checkout",
        metric: "$168.00",
        status: "Authorized",
        tone: "indigo",
        updated: "42m ago",
      },
    ],
    healthItems: [
      { label: "Card & Wallet Rails", value: "Operational" },
      { label: "Auto-Reconciliation", value: "Active" },
      { label: "Ledger Integrity", value: "SHA-256 Verified" },
    ],
  },
  {
    id: "ecommerce",
    href: "/ecommerce",
    label: "E-Commerce",
    title: "E-Commerce Storefront & Fulfillment",
    tagline: "Headless Storefront & Fulfillment",
    headline: "Sync online carts, storefront orders, and courier dispatch in milliseconds.",
    subtitle: "Live online cart reservations, storefront order orchestration, and courier dispatch tracking.",
    badge: "Storefront Synced",
    shortBadge: "Live",
    quickSummary: "Storefronts & fulfillment SLA",
    metricLabel: "Fulfillment SLA",
    metricValue: "98.9%",
    delta: "Live storefront sync",
    icon: ShoppingBag,
    accentWrap:
      "bg-violet-50 dark:bg-emerald-400/15 border-violet-200/80 dark:border-emerald-400/30 text-violet-600 dark:text-emerald-300",
    barGradient: "from-violet-500 to-indigo-500 dark:from-teal-300 dark:to-emerald-400",
    chartTitle: "Storefront Fulfillment Speed",
    chartDelta: "98.9% on-time",
    chartBars: [48, 60, 68, 72, 81, 86, 92, 97],
    highlights: [
      { label: "Online Storefronts", value: "Connected", status: "live" },
      { label: "Cart Reservation", value: "Instant Lock", status: "ok" },
      { label: "Dispatch Tracking", value: "End-to-End", status: "ok" },
    ],
    kpis: [
      { label: "Live Storefront Orders", value: "218", sub: "Synced across storefronts", delta: "+22%" },
      { label: "Fulfillment SLA", value: "98.9%", sub: "Same-day dispatch", delta: "Optimal" },
      { label: "Active Carts", value: "84", sub: "Real-time checkout lock", delta: "Live" },
      { label: "Return Rate", value: "1.2%", sub: "Below industry avg", delta: "-0.4%" },
    ],
    columns: ["Shipment & Customer", "Carrier", "Items", "Fulfillment", "Updated"],
    statuses: ["ALL", "Shipped", "Packing", "Delivered"],
    rows: [
      {
        id: "WEB-7402",
        primary: "Nadia Rahman · Dhaka",
        secondary: "WEB-7402 · Express Air",
        channel: "NovaCourier Pro",
        metric: "3 items · $245",
        status: "Shipped",
        tone: "indigo",
        updated: "4m ago",
      },
      {
        id: "WEB-7401",
        primary: "Tariq Hasan · Chattogram",
        secondary: "WEB-7401 · Standard",
        channel: "Pathao Logistics",
        metric: "1 item · $89",
        status: "Packing",
        tone: "amber",
        updated: "12m ago",
      },
      {
        id: "WEB-7400",
        primary: "Sadia Karim · Sylhet",
        secondary: "WEB-7400 · Priority",
        channel: "NovaCourier Pro",
        metric: "5 items · $412",
        status: "Delivered",
        tone: "emerald",
        updated: "29m ago",
      },
      {
        id: "WEB-7399",
        primary: "Rafiq Ahmed · Khulna",
        secondary: "WEB-7399 · Standard",
        channel: "Steadfast Parcel",
        metric: "2 items · $134",
        status: "Shipped",
        tone: "indigo",
        updated: "54m ago",
      },
    ],
    healthItems: [
      { label: "Web & Mobile Storefronts", value: "2 Connected" },
      { label: "Checkout Lock Sync", value: "Instant" },
      { label: "Courier Webhook Feed", value: "Live" },
    ],
  },
];

export const COMMERCE_MODULE_MAP: Record<CommerceModuleKey, CommerceModuleConfig> =
  COMMERCE_MODULES.reduce(
    (acc, mod) => {
      acc[mod.id] = mod;
      return acc;
    },
    {} as Record<CommerceModuleKey, CommerceModuleConfig>
  );
