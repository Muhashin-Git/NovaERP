import {
  Boxes,
  Building2,
  ClipboardList,
  CreditCard,
  KeyRound,
  LayoutDashboard,
  LucideIcon,
  MessageSquare,
  Plug,
  Settings,
  ShoppingBag,
  Sparkles,
  TrendingUp,
} from "lucide-react";
import type { ErpModuleKey } from "@/modules/shared/types";

export interface NavItem {
  href: string;
  label: string;
  shortLabel: string;
  desc: string;
  section: "Operations" | "Intelligence" | "Governance";
  icon: LucideIcon;
  shortcut: string;
  chordKey: string;
  badgeKey?: "devices" | "events" | "chat";
  moduleKey?: ErpModuleKey;
  /** Optional permission code required to view this non-module nav item. */
  permCode?: string;
}

export const NAV_ITEMS: NavItem[] = [
  {
    href: "/dashboard",
    label: "Command Overview",
    shortLabel: "Overview",
    desc: "Live executive ERP telemetry, revenue, procurement & zero-trust posture",
    section: "Operations",
    icon: LayoutDashboard,
    shortcut: "G D",
    chordKey: "d",
  },
  {
    href: "/material-management",
    label: "Material Management",
    shortLabel: "Materials",
    desc: "Stores, requisitions, QA stock posting, audits & valuation reports",
    section: "Operations",
    icon: Boxes,
    shortcut: "G T",
    chordKey: "t",
    moduleKey: "material-management",
  },
  {
    href: "/procurement",
    label: "Procurement",
    shortLabel: "Procurement",
    desc: "RFQs, quotation comparison, PO verify, AI 3-way invoices & vendor ledgers",
    section: "Operations",
    icon: ClipboardList,
    shortcut: "G R",
    chordKey: "r",
    moduleKey: "procurement",
  },
  {
    href: "/sales",
    label: "Sales",
    shortLabel: "Sales",
    desc: "Omnichannel POS, B2B orders & revenue velocity",
    section: "Operations",
    icon: TrendingUp,
    shortcut: "G L",
    chordKey: "l",
    moduleKey: "sales",
  },
  {
    href: "/payments",
    label: "Payments",
    shortLabel: "Payments",
    desc: "Instant settlements, gateway rails & reconciliation",
    section: "Operations",
    icon: CreditCard,
    shortcut: "G M",
    chordKey: "m",
    permCode: "pay.payments",
  },
  {
    href: "/ecommerce",
    label: "E-Commerce",
    shortLabel: "E-Commerce",
    desc: "Online storefronts, order sync & fulfillment",
    section: "Operations",
    icon: ShoppingBag,
    shortcut: "G E",
    chordKey: "e",
    permCode: "ecom.ecommerce",
  },
  {
    href: "/vendor-portal",
    label: "Vendor Portal",
    shortLabel: "Vendors",
    desc: "Self-service supplier directory, RFQs, AI bid scoring & PO invoicing",
    section: "Operations",
    icon: Building2,
    shortcut: "G V",
    chordKey: "v",
    permCode: "vp.vendor-portal",
  },
  {
    href: "/integrations",
    label: "Integrations & Webhooks",
    shortLabel: "Integrations",
    desc: "bKash, SSLCommerz, Stripe, Shopify, Pathao, Steadfast & HMAC Webhooks",
    section: "Operations",
    icon: Plug,
    shortcut: "G N",
    chordKey: "n",
    permCode: "int.integrations",
  },
  {
    href: "/ai-copilot",
    label: "AI Copilot",
    shortLabel: "AI Copilot",
    desc: "RBAC-aware bilingual LLM ERP assistant & automated invoice intelligence",
    section: "Intelligence",
    icon: Sparkles,
    shortcut: "G I",
    chordKey: "i",
    permCode: "ai.ai-copilot",
  },
  {
    href: "/chat",
    label: "Live Chat",
    shortLabel: "Live Chat",
    desc: "Real-time team channels, direct messages & Nova assistant",
    section: "Intelligence",
    icon: MessageSquare,
    shortcut: "G C",
    chordKey: "c",
    badgeKey: "chat",
  },
  {
    href: "/user-access-control",
    label: "User & Security Control",
    shortLabel: "Security",
    desc: "Enterprise IAM, RBAC/ABAC, SoD, MFA, active sessions & SHA-256 audit",
    section: "Governance",
    icon: KeyRound,
    shortcut: "G U",
    chordKey: "u",
    moduleKey: "user-access-control",
  },
  {
    href: "/settings",
    label: "Workspace Settings",
    shortLabel: "Settings",
    desc: "Account identity, personal trusted devices, sign-in log & appearance",
    section: "Governance",
    icon: Settings,
    shortcut: "G P",
    chordKey: "p",
  },
];

export const NAV_SECTIONS: Array<NavItem["section"]> = [
  "Operations",
  "Intelligence",
  "Governance",
];

export function isActivePath(pathname: string, href: string): boolean {
  return pathname === href || pathname.startsWith(`${href}/`);
}

export function getNavByPath(pathname: string): NavItem {
  return NAV_ITEMS.find((item) => isActivePath(pathname, item.href)) ?? NAV_ITEMS[0];
}
