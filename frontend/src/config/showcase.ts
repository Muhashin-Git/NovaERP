import { LucideIcon, ShieldCheck, Sparkles, TrendingUp } from "lucide-react";
import type { ShowcasePillarKey } from "@/types";

export interface ShowcasePillarConfig {
  id: ShowcasePillarKey;
  label: string;
  tagline: string;
  headline: string;
  metricLabel: string;
  metricValue: string;
  delta: string;
  icon: LucideIcon;
  accentWrap: string;
  barGradient: string;
  chartBars: number[];
  highlights: Array<{ label: string; value: string; status?: "ok" | "live" }>;
}

export const SHOWCASE_PILLARS: ShowcasePillarConfig[] = [
  {
    id: "commerce",
    label: "Omnichannel POS",
    tagline: "Offline-First Retail & Connectors",
    headline: "Run offline-resilient POS checkouts synced with bKash, SSLCommerz, Stripe, Shopify & couriers.",
    metricLabel: "Sync Architecture",
    metricValue: "Offline-First",
    delta: "IndexedDB + PostgreSQL",
    icon: TrendingUp,
    accentWrap:
      "bg-sky-50 dark:bg-teal-500/15 border-sky-200/80 dark:border-teal-400/30 text-sky-600 dark:text-teal-300",
    barGradient: "from-sky-500 to-indigo-500 dark:from-teal-400 dark:to-emerald-400",
    chartBars: [52, 64, 68, 74, 82, 87, 93, 98],
    highlights: [
      { label: "POS Terminal", value: "PWA Offline Queue", status: "live" },
      { label: "Payment Rails", value: "bKash · Stripe · SSL", status: "ok" },
      { label: "Webhooks", value: "HMAC-SHA256 Signed", status: "ok" },
    ],
  },
  {
    id: "intelligence",
    label: "AI Copilot & OCR",
    tagline: "RBAC-Aware ERP Assistant",
    headline: "Query live PostgreSQL data in English or Bengali and automate PO-GRN-Invoice 3-way matching.",
    metricLabel: "3-Way Match Engine",
    metricValue: "PO · GRN · INV",
    delta: "Line-level variance guard",
    icon: Sparkles,
    accentWrap:
      "bg-indigo-50 dark:bg-emerald-500/15 border-indigo-200/80 dark:border-emerald-400/30 text-indigo-600 dark:text-emerald-300",
    barGradient: "from-indigo-500 to-violet-500 dark:from-emerald-400 dark:to-teal-300",
    chartBars: [48, 59, 71, 76, 84, 90, 94, 99],
    highlights: [
      { label: "Tool Gating", value: "Default-Deny RBAC", status: "live" },
      { label: "Vendor Portal", value: "AI Bid Scoring", status: "ok" },
      { label: "Languages", value: "English & বাংলা", status: "ok" },
    ],
  },
  {
    id: "security",
    label: "Zero-Trust IAM",
    tagline: "Enterprise Governance & Audit",
    headline: "Enforce RBAC + ABAC isolation, Segregation of Duties, Argon2id, TOTP MFA & hash-chained logs.",
    metricLabel: "Cryptographic Audit",
    metricValue: "SHA-256 Chain",
    delta: "Append-only DB trigger",
    icon: ShieldCheck,
    accentWrap:
      "bg-emerald-50 dark:bg-emerald-500/15 border-emerald-200/80 dark:border-emerald-400/30 text-emerald-600 dark:text-emerald-300",
    barGradient: "from-emerald-500 to-teal-400 dark:from-emerald-400 dark:to-cyan-300",
    chartBars: [66, 72, 78, 84, 88, 92, 96, 100],
    highlights: [
      { label: "Auth Stack", value: "Argon2id + TOTP", status: "live" },
      { label: "Governance", value: "SoD + JIT Approvals", status: "ok" },
      { label: "Sessions", value: "JWT JTI Revocation", status: "ok" },
    ],
  },
];

export const SHOWCASE_PILLAR_MAP: Record<ShowcasePillarKey, ShowcasePillarConfig> =
  SHOWCASE_PILLARS.reduce(
    (acc, pillar) => {
      acc[pillar.id] = pillar;
      return acc;
    },
    {} as Record<ShowcasePillarKey, ShowcasePillarConfig>
  );
