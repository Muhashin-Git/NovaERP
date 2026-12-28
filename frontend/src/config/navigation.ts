import {
  Activity,
  Boxes,
  ClipboardList,
  CreditCard,
  LayoutDashboard,
  LucideIcon,
  MessageSquare,
  Settings,
  ShieldCheck,
  ShoppingBag,
  TrendingUp,
} from "lucide-react";
import type { ErpModuleKey } from "@/modules/shared/types";

export interface NavItem {
  href: string;
  label: string;
  shortLabel: string;
  desc: string;
  section: "Commerce OS" | "Security" | "System";
  icon: LucideIcon;
  shortcut: string;
  chordKey: string;
  badgeKey?: "devices" | "events" | "chat";
  moduleKey?: ErpModuleKey;
}

export const NAV_ITEMS: NavItem[] = [
  {
    href: "/dashboard",
    label: "Command Overview",
    shortLabel: "Overview",
    desc: "Unified Commerce OS KPIs & zero-trust telemetry",
    section: "Commerce OS",
    icon: LayoutDashboard,
    shortcut: "G D",
    chordKey: "d",
  },
  {
    href: "/material-management",
    label: "Material Management",
    shortLabel: "Materials",
    desc: "Stores, requisitions, QA stock posting, audits & reports",
    section: "Commerce OS",
    icon: Boxes,
    shortcut: "G T",
    chordKey: "t",
    moduleKey: "material-management",
  },
  {
    href: "/procurement",
    label: "Procurement",
    shortLabel: "Procurement",
    desc: "RFQs, quotation comparison, PO verify, invoices & ledgers",
    section: "Commerce OS",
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
    section: "Commerce OS",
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
    section: "Commerce OS",
    icon: CreditCard,
    shortcut: "G M",
    chordKey: "m",
  },
  {
    href: "/ecommerce",
    label: "E-Commerce",
    shortLabel: "E-Commerce",
    desc: "Online storefronts, order sync & fulfillment",
    section: "Commerce OS",
    icon: ShoppingBag,
    shortcut: "G E",
    chordKey: "e",
  },
  {
    href: "/chat",
    label: "Live Chat",
    shortLabel: "Live Chat",
    desc: "Team channels & real-time direct messaging",
    section: "Commerce OS",
    icon: MessageSquare,
    shortcut: "G C",
    chordKey: "c",
    badgeKey: "chat",
  },
  {
    href: "/security",
    label: "Security & Devices",
    shortLabel: "Security",
    desc: "Trusted devices, fingerprints & zero-trust guard",
    section: "Security",
    icon: ShieldCheck,
    shortcut: "G S",
    chordKey: "s",
    badgeKey: "devices",
  },
  {
    href: "/activity",
    label: "Audit & Activity",
    shortLabel: "Activity",
    desc: "Live OTP challenges & verification timeline",
    section: "Security",
    icon: Activity,
    shortcut: "G A",
    chordKey: "a",
    badgeKey: "events",
  },
  {
    href: "/settings",
    label: "Workspace Settings",
    shortLabel: "Settings",
    desc: "Account identity, appearance & preferences",
    section: "System",
    icon: Settings,
    shortcut: "G P",
    chordKey: "p",
  },
];

export const NAV_SECTIONS: Array<NavItem["section"]> = [
  "Commerce OS",
  "Security",
  "System",
];

export function isActivePath(pathname: string, href: string): boolean {
  return pathname === href || pathname.startsWith(`${href}/`);
}

export function getNavByPath(pathname: string): NavItem {
  return NAV_ITEMS.find((item) => isActivePath(pathname, item.href)) ?? NAV_ITEMS[0];
}
