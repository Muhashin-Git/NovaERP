"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import {
  Activity,
  ArrowUpRight,
  Boxes,
  Building2,
  Check,
  CheckCircle2,
  ClipboardList,
  Clock,
  Copy,
  FileCheck2,
  Fingerprint,
  KeyRound,
  Lock,
  MessageSquare,
  Plug,
  Receipt,
  RefreshCw,
  ScanBarcode,
  Settings,
  ShieldCheck,
  Sparkles,
  TrendingUp,
  Users,
  WifiOff,
} from "lucide-react";
import { apiRequest, getStoredUser } from "@/lib/api";
import { DeviceMetadata, getDeviceMetadata } from "@/lib/device";
import { formatRelativeTime, getGreeting } from "@/lib/format";
import { EASE_CURVE } from "@/config/motion";
import { useAccess } from "@/providers/AccessProvider";
import { useToast } from "@/providers/ToastProvider";
import { DeviceIcon } from "@/components/ui/DeviceIcon";
import type { DashboardSummary } from "@/types";

export default function DashboardPage() {
  const { toast } = useToast();
  const { allowedNavItems, can } = useAccess();

  const [session, setSession] = useState<DeviceMetadata | null>(null);
  const [data, setData] = useState<DashboardSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [lastSynced, setLastSynced] = useState("");
  const [greeting, setGreeting] = useState("Welcome back");
  const [userName, setUserName] = useState("Administrator");
  const [dateLabel, setDateLabel] = useState("");
  const [timeLabel, setTimeLabel] = useState("");
  const [copiedFp, setCopiedFp] = useState(false);
  const [activeFeed, setActiveFeed] = useState<"commerce" | "invoices" | "security">("commerce");

  const fetchSummary = useCallback(
    (isManual = false) => {
      if (isManual) setRefreshing(true);
      apiRequest<DashboardSummary>("/dashboard/summary")
        .then((res) => {
          setData(res);
          setLastSynced(new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }));
          if (isManual) {
            toast({
              title: "Executive telemetry synced",
              description: "Latest live PostgreSQL aggregates loaded.",
              variant: "success",
            });
          }
        })
        .catch((err) => {
          console.error(err);
          if (isManual) {
            toast({
              title: "Sync failed",
              description: "Unable to refresh workspace metrics right now.",
              variant: "error",
            });
          }
        })
        .finally(() => {
          setLoading(false);
          setRefreshing(false);
        });
    },
    [toast]
  );

  useEffect(() => {
    const user = getStoredUser<{ full_name?: string }>();
    setSession(getDeviceMetadata());
    setUserName(user?.full_name || "Administrator");

    const updateClock = () => {
      const now = new Date();
      setGreeting(getGreeting(now.getHours()));
      setDateLabel(now.toLocaleDateString([], { weekday: "short", month: "short", day: "numeric" }));
      setTimeLabel(now.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }));
    };

    updateClock();
    const timer = setInterval(updateClock, 30000);
    fetchSummary(false);
    return () => clearInterval(timer);
  }, [fetchSummary]);

  const handleCopyFingerprint = () => {
    if (!session?.device_fingerprint) return;
    navigator.clipboard
      ?.writeText(session.device_fingerprint)
      .then(() => {
        setCopiedFp(true);
        toast({
          title: "Device fingerprint copied",
          description: session.device_fingerprint.slice(0, 24) + "…",
          variant: "info",
        });
        setTimeout(() => setCopiedFp(false), 1800);
      })
      .catch(() => {});
  };

  if (loading) {
    return (
      <div className="space-y-5">
        <div className="h-36 rounded-2xl surface-card skeleton-shimmer" />
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-36 rounded-2xl surface-card skeleton-shimmer" />
          ))}
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="lg:col-span-8 space-y-5">
            <div className="h-72 rounded-2xl surface-card skeleton-shimmer" />
            <div className="h-56 rounded-2xl surface-card skeleton-shimmer" />
          </div>
          <div className="lg:col-span-4 space-y-5">
            <div className="h-64 rounded-2xl surface-card skeleton-shimmer" />
            <div className="h-56 rounded-2xl surface-card skeleton-shimmer" />
          </div>
        </div>
      </div>
    );
  }

  const kpis = data?.kpis;
  const ent = data?.enterprise;

  const trustedCount = kpis?.trusted_devices ?? 0;
  const openAlerts = kpis?.open_security_alerts ?? 0;
  const activeUsers = kpis?.active_users ?? 0;
  const onlineUsers = kpis?.online_users ?? 1;

  const securityScore = Math.max(82, (trustedCount > 0 ? 98 : 92) - Math.min(openAlerts * 2, 10));
  const ringRadius = 38;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const ringOffset = ringCircumference * (1 - securityScore / 100);

  const executiveKpis = [
    {
      label: "POS & Synced Revenue",
      value: `$${(ent?.pos_revenue ?? 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`,
      meta: `${ent?.pos_receipts_count ?? 0} POS receipts · ${(ent?.connected_connectors ?? 0)}/${ent?.total_connectors ?? 0} connectors live`,
      pill: "Sales & POS",
      href: "/sales",
      icon: TrendingUp,
      accentBar: "from-sky-500 to-indigo-500 dark:from-teal-400 dark:to-emerald-400",
      iconWrap:
        "bg-sky-50 dark:bg-teal-500/15 border-sky-200/75 dark:border-teal-400/25 text-sky-600 dark:text-teal-300",
    },
    {
      label: "Procurement & 3-Way Match",
      value: String(ent?.active_pos ?? 0),
      meta: `${ent?.open_rfqs ?? 0} open RFQs · ${ent?.pending_invoice_matches ?? 0} pending AI matches`,
      pill: `${ent?.approved_suppliers ?? 0} Vendors`,
      href: "/procurement",
      icon: ClipboardList,
      accentBar: "from-amber-500 to-orange-500 dark:from-amber-400 dark:to-emerald-400",
      iconWrap:
        "bg-amber-50 dark:bg-amber-400/15 border-amber-200/75 dark:border-amber-300/25 text-amber-600 dark:text-amber-300",
    },
    {
      label: "Inventory & Warehouses",
      value: String(ent?.catalog_items ?? 0),
      meta: `${ent?.stores_count ?? 0} configured stores & departments`,
      pill: "Catalog Live",
      href: "/material-management",
      icon: Boxes,
      accentBar: "from-indigo-500 to-violet-500 dark:from-[#006A4E] dark:to-emerald-400",
      iconWrap:
        "bg-indigo-50 dark:bg-emerald-500/15 border-indigo-200/75 dark:border-emerald-400/25 text-indigo-600 dark:text-emerald-300",
    },
    {
      label: "Zero-Trust Identity",
      value: `${activeUsers} Users`,
      meta: `${onlineUsers} online · ${trustedCount} trusted · ${openAlerts} open alerts`,
      pill: openAlerts === 0 ? "Clean" : `${openAlerts} Alerts`,
      href: "/user-access-control",
      icon: ShieldCheck,
      accentBar: "from-emerald-500 to-teal-500 dark:from-emerald-400 dark:to-teal-300",
      iconWrap:
        "bg-emerald-50 dark:bg-emerald-500/15 border-emerald-200/75 dark:border-emerald-400/25 text-emerald-600 dark:text-emerald-300",
    },
  ];

  const workspaceCards = allowedNavItems.filter(
    (item) => item.href !== "/dashboard" && item.href !== "/settings"
  );

  const posReceipts = data?.recent_pos_receipts ?? [];
  const syncTxns = data?.recent_synced_transactions ?? [];
  const invoiceMatches = data?.recent_invoice_matches ?? [];
  const securityEvents = data?.recent_security_events ?? [];

  return (
    <div className="space-y-5">
      {/* Executive Command Hero */}
      <section className="surface-card rounded-2xl p-6 sm:p-7 overflow-hidden">
        <div className="pointer-events-none absolute -top-20 -right-14 h-56 w-56 rounded-full bg-indigo-500/10 dark:bg-[#006A4E]/35 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-20 left-1/3 h-44 w-44 rounded-full bg-sky-400/10 dark:bg-emerald-400/15 blur-3xl" />
        <div className="top-sheen" />

        <div className="relative flex flex-col lg:flex-row lg:items-center justify-between gap-5">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-indigo-50 dark:bg-emerald-500/15 border border-indigo-200/75 dark:border-emerald-400/25 px-2.5 py-0.5 text-[11px] font-semibold text-indigo-700 dark:text-emerald-200">
                <Building2 className="h-3 w-3" />
                {data?.company_name || "NovaERP"} · #{data?.company_no ?? 1}
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 dark:bg-emerald-500/15 border border-emerald-200/75 dark:border-emerald-400/25 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700 dark:text-emerald-300">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 dark:bg-emerald-400" />
                Zero-Trust Active · {onlineUsers} Online
              </span>
              {dateLabel && (
                <span className="inline-flex items-center gap-1.5 rounded-full surface-subtle px-2.5 py-0.5 text-[11px] font-medium text-slate-500 dark:text-emerald-100/70 tabular-nums">
                  <Clock className="h-3 w-3 text-slate-400 dark:text-emerald-300/65" />
                  {dateLabel} · {timeLabel}
                </span>
              )}
            </div>

            <h1 className="text-2xl sm:text-[28px] font-bold tracking-tight text-slate-900 dark:text-emerald-50 leading-tight">
              {greeting},{" "}
              <span className="bg-gradient-to-r from-indigo-600 via-blue-600 to-sky-500 dark:from-emerald-300 dark:via-teal-300 dark:to-emerald-400 bg-clip-text text-transparent">
                {userName}
              </span>
            </h1>

            <p className="text-[13px] text-slate-500 dark:text-emerald-100/65 max-w-2xl">
              Live enterprise command center unifying Operations, Procurement AI 3-Way Match, Offline-First POS, Omnichannel Connectors &amp; Zero-Trust Governance.
              {lastSynced && (
                <span className="ml-2 text-[11.5px] font-mono text-slate-400 dark:text-emerald-200/50">
                  · Synced {lastSynced}
                </span>
              )}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => fetchSummary(true)}
              disabled={refreshing}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200/90 dark:border-emerald-300/[0.15] bg-white/95 dark:bg-emerald-300/[0.06] hover:border-indigo-300 dark:hover:border-emerald-400/40 px-3 py-2 text-xs font-semibold text-slate-700 dark:text-emerald-100 shadow-xs transition-all"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 text-slate-400 dark:text-emerald-300/80 ${
                  refreshing ? "animate-spin text-indigo-600 dark:text-emerald-300" : ""
                }`}
              />
              {refreshing ? "Syncing..." : "Sync"}
            </button>

            {can("sl.point-of-sales", "VIEW") && (
              <Link
                href="/sales/forms/transaction/point-of-sales"
                className="inline-flex items-center gap-1.5 rounded-xl border border-indigo-200/90 dark:border-emerald-400/35 bg-indigo-50/90 dark:bg-emerald-500/15 hover:bg-indigo-100/90 dark:hover:bg-emerald-500/25 px-3.5 py-2 text-xs font-semibold text-indigo-700 dark:text-emerald-200 shadow-xs transition-all"
              >
                <ScanBarcode className="h-3.5 w-3.5" />
                POS Terminal
              </Link>
            )}

            {can("ai.ai-copilot", "VIEW") && (
              <Link
                href="/ai-copilot"
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200/90 dark:border-emerald-300/[0.15] bg-white/95 dark:bg-emerald-300/[0.06] hover:border-indigo-300 dark:hover:border-emerald-400/40 px-3.5 py-2 text-xs font-semibold text-slate-700 dark:text-emerald-100 shadow-xs transition-all"
              >
                <Sparkles className="h-3.5 w-3.5 text-indigo-500 dark:text-emerald-300" />
                AI Copilot
              </Link>
            )}

            <Link
              href="/user-access-control"
              className="group inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-indigo-600 to-blue-600 hover:from-indigo-500 hover:to-blue-500 dark:from-[#006A4E] dark:to-emerald-600 dark:hover:from-emerald-600 dark:hover:to-teal-500 px-4 py-2 text-xs font-semibold text-white shadow-luminous dark:shadow-luminous-emerald transition-all"
            >
              Security Control
              <ArrowUpRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
            </Link>
          </div>
        </div>
      </section>

      {/* 4-Column Live PostgreSQL Enterprise KPIs */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {executiveKpis.map((m) => (
          <Link
            key={m.label}
            href={m.href}
            className="block surface-card-hover rounded-2xl p-5 overflow-hidden group h-full"
          >
            <div
              className={`pointer-events-none absolute inset-x-0 top-0 h-[2px] bg-gradient-to-r ${m.accentBar} opacity-75 group-hover:opacity-100 transition-opacity`}
            />
            <div className="flex items-start justify-between gap-2">
              <div>
                <span className="text-[11.5px] font-semibold text-slate-500 dark:text-emerald-100/65">
                  {m.label}
                </span>
                <div className="mt-2.5 text-[26px] font-bold tracking-tight tabular-nums text-slate-900 dark:text-emerald-50 leading-none">
                  {m.value}
                </div>
              </div>
              <span
                className={`h-9 w-9 rounded-xl border flex items-center justify-center shrink-0 transition-transform group-hover:scale-105 ${m.iconWrap}`}
              >
                <m.icon className="h-4 w-4" />
              </span>
            </div>

            <div className="mt-4 pt-3 border-t border-slate-100 dark:border-emerald-300/[0.08] flex items-center justify-between gap-2">
              <span className="text-[11px] text-slate-500 dark:text-emerald-200/55 truncate">
                {m.meta}
              </span>
              <span className="inline-flex items-center rounded-md bg-slate-100/90 dark:bg-emerald-300/[0.08] px-1.5 py-0.5 text-[10px] font-semibold text-slate-600 dark:text-emerald-200/80 shrink-0">
                {m.pill}
              </span>
            </div>
          </Link>
        ))}
      </section>

      {/* Main 12-Column Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-8 space-y-5">
          {/* Live Operational Intelligence Feed */}
          <section className="surface-card rounded-2xl overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200/75 dark:border-emerald-300/[0.09] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="h-9 w-9 rounded-xl bg-indigo-50 dark:bg-emerald-500/15 border border-indigo-200/75 dark:border-emerald-400/25 flex items-center justify-center shrink-0">
                  <Activity className="h-4 w-4 text-indigo-600 dark:text-emerald-300" />
                </div>
                <div>
                  <h2 className="text-sm font-semibold text-slate-900 dark:text-emerald-50">
                    Live Operational Telemetry
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-emerald-100/60">
                    Real-time PostgreSQL transactions across POS, AI OCR &amp; Zero-Trust auth
                  </p>
                </div>
              </div>

              <div className="inline-flex items-center gap-1 rounded-xl bg-slate-100/90 dark:bg-emerald-300/[0.06] border border-slate-200/75 dark:border-emerald-300/[0.10] p-1">
                {(
                  [
                    { id: "commerce", label: "POS & Connectors" },
                    { id: "invoices", label: "AI 3-Way Match" },
                    { id: "security", label: "Auth Audit" },
                  ] as const
                ).map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setActiveFeed(t.id)}
                    className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold transition-all ${
                      activeFeed === t.id
                        ? "bg-white dark:bg-[#0e2d24] text-slate-900 dark:text-emerald-50 shadow-xs"
                        : "text-slate-500 dark:text-emerald-200/60 hover:text-slate-900 dark:hover:text-emerald-100"
                    }`}
                  >
                    {t.label}
                  </button>
                ))}
              </div>
            </div>

            {activeFeed === "commerce" && (
              <div className="divide-y divide-slate-100 dark:divide-emerald-300/[0.07]">
                {posReceipts.length === 0 && syncTxns.length === 0 ? (
                  <div className="px-5 py-10 text-center text-xs text-slate-400 dark:text-emerald-200/55">
                    No POS receipts or synced connector transactions yet. Launch POS or trigger a connector sync.
                  </div>
                ) : (
                  <>
                    {posReceipts.map((r) => (
                      <div
                        key={`pos-${r.pos_receipt_no}`}
                        className="px-5 py-3.5 flex items-center justify-between gap-4 text-xs hover:bg-slate-50/75 dark:hover:bg-emerald-300/[0.035] transition-colors"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <span className="h-8 w-8 rounded-lg bg-sky-50 dark:bg-teal-500/15 border border-sky-200/75 dark:border-teal-400/25 flex items-center justify-center text-sky-600 dark:text-teal-300 shrink-0">
                            <Receipt className="h-4 w-4" />
                          </span>
                          <div className="min-w-0">
                            <div className="flex items-center gap-2">
                              <span className="font-semibold font-mono text-slate-900 dark:text-emerald-50">
                                {r.receipt_number}
                              </span>
                              {r.synced_from_offline && (
                                <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 dark:bg-amber-500/15 border border-amber-200/75 dark:border-amber-400/25 px-1.5 py-0.5 text-[9.5px] font-semibold text-amber-700 dark:text-amber-300">
                                  <WifiOff className="h-2.5 w-2.5" />
                                  Offline Sync
                                </span>
                              )}
                            </div>
                            <div className="text-[11px] text-slate-400 dark:text-emerald-200/55 truncate">
                              {r.customer_name} · {r.branch_name} ({r.channel})
                            </div>
                          </div>
                        </div>
                        <div className="text-right shrink-0">
                          <div className="font-bold tabular-nums text-slate-900 dark:text-emerald-50">
                            ${r.grand_total.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                          </div>
                          <div className="text-[10.5px] text-slate-400 dark:text-emerald-200/50">
                            {formatRelativeTime(r.issued_at ?? undefined)}
                          </div>
                        </div>
                      </div>
                    ))}
                    {syncTxns.map((t) => (
                      <div
                        key={`sync-${t.sync_txn_no}`}
                        className="px-5 py-3.5 flex items-center justify-between gap-4 text-xs hover:bg-slate-50/75 dark:hover:bg-emerald-300/[0.035] transition-colors"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <span className="h-8 w-8 rounded-lg bg-indigo-50 dark:bg-emerald-500/15 border border-indigo-200/75 dark:border-emerald-400/25 flex items-center justify-center text-indigo-600 dark:text-emerald-300 shrink-0">
                            <Plug className="h-4 w-4" />
                          </span>
                          <div className="min-w-0">
                            <div className="flex items-center gap-2">
                              <span className="font-semibold font-mono text-slate-900 dark:text-emerald-50">
                                {t.external_ref}
                              </span>
                              <span className="rounded-md bg-slate-100 dark:bg-emerald-300/[0.08] px-1.5 py-0.5 text-[9.5px] font-semibold text-slate-600 dark:text-emerald-200/75">
                                {t.category}
                              </span>
                            </div>
                            <div className="text-[11px] text-slate-400 dark:text-emerald-200/55 truncate">
                              {t.customer_or_party} · {t.channel_label}
                            </div>
                          </div>
                        </div>
                        <div className="text-right shrink-0">
                          <div className="font-bold tabular-nums text-slate-900 dark:text-emerald-50">
                            {t.currency_code} {t.amount.toLocaleString()}
                          </div>
                          <div className="text-[10.5px] text-emerald-600 dark:text-emerald-300 font-semibold">
                            {t.status}
                          </div>
                        </div>
                      </div>
                    ))}
                  </>
                )}
              </div>
            )}

            {activeFeed === "invoices" && (
              <div className="divide-y divide-slate-100 dark:divide-emerald-300/[0.07]">
                {invoiceMatches.length === 0 ? (
                  <div className="px-5 py-10 text-center text-xs text-slate-400 dark:text-emerald-200/55">
                    No AI 3-way invoice matches recorded yet. Open Procurement → AI Invoice 3-Way Match.
                  </div>
                ) : (
                  invoiceMatches.map((m) => {
                    const clean = m.match_status === "MATCHED";
                    return (
                      <div
                        key={m.match_no}
                        className="px-5 py-3.5 flex items-center justify-between gap-4 text-xs hover:bg-slate-50/75 dark:hover:bg-emerald-300/[0.035] transition-colors"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <span
                            className={`h-8 w-8 rounded-lg border flex items-center justify-center shrink-0 ${
                              clean
                                ? "bg-emerald-50 dark:bg-emerald-500/15 border-emerald-200/75 dark:border-emerald-400/25 text-emerald-600 dark:text-emerald-300"
                                : "bg-amber-50 dark:bg-amber-500/15 border-amber-200/75 dark:border-amber-400/25 text-amber-600 dark:text-amber-300"
                            }`}
                          >
                            <FileCheck2 className="h-4 w-4" />
                          </span>
                          <div className="min-w-0">
                            <div className="font-semibold font-mono text-slate-900 dark:text-emerald-50">
                              {m.invoice_number}
                            </div>
                            <div className="text-[11px] text-slate-400 dark:text-emerald-200/55 truncate">
                              {m.supplier_name} · Variance: {m.currency_code} {m.variance_amount >= 0 ? "+" : ""}
                              {m.variance_amount.toFixed(2)}
                            </div>
                          </div>
                        </div>
                        <div className="text-right shrink-0">
                          <div className="font-bold tabular-nums text-slate-900 dark:text-emerald-50">
                            {m.currency_code} {m.extracted_total.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                          </div>
                          <span
                            className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[10px] font-semibold mt-0.5 ${
                              clean
                                ? "bg-emerald-50 dark:bg-emerald-500/15 border-emerald-200/80 dark:border-emerald-400/25 text-emerald-700 dark:text-emerald-300"
                                : "bg-amber-50 dark:bg-amber-500/15 border-amber-200/80 dark:border-amber-400/25 text-amber-700 dark:text-amber-300"
                            }`}
                          >
                            {m.match_status} · {m.approval_status}
                          </span>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            )}

            {activeFeed === "security" && (
              <div className="divide-y divide-slate-100 dark:divide-emerald-300/[0.07]">
                {securityEvents.length === 0 ? (
                  <div className="px-5 py-10 text-center text-xs text-slate-400 dark:text-emerald-200/55">
                    No recent OTP authentication challenges recorded.
                  </div>
                ) : (
                  securityEvents.map((ev) => {
                    const isVerified = ev.status === "VERIFIED";
                    return (
                      <div
                        key={ev.otp_no}
                        className="px-5 py-3.5 flex items-center justify-between gap-4 text-xs hover:bg-slate-50/75 dark:hover:bg-emerald-300/[0.035] transition-colors"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <span
                            className={`h-2.5 w-2.5 rounded-full shrink-0 ring-4 ${
                              isVerified
                                ? "bg-emerald-500 ring-emerald-500/15"
                                : "bg-amber-500 ring-amber-500/15"
                            }`}
                          />
                          <div className="min-w-0">
                            <div className="font-semibold text-slate-900 dark:text-emerald-50 truncate">
                              {ev.device_name}
                            </div>
                            <div className="text-[11px] font-mono text-slate-400 dark:text-emerald-200/55">
                              {ev.purpose} · {ev.ip_address}
                            </div>
                          </div>
                        </div>
                        <span
                          className={`shrink-0 rounded-full border px-2.5 py-0.5 text-[10.5px] font-semibold ${
                            isVerified
                              ? "bg-emerald-50 dark:bg-emerald-500/15 border-emerald-200/80 dark:border-emerald-400/25 text-emerald-700 dark:text-emerald-300"
                              : "bg-amber-50 dark:bg-amber-500/15 border-amber-200/80 dark:border-amber-400/25 text-amber-700 dark:text-amber-300"
                          }`}
                        >
                          {ev.status}
                        </span>
                      </div>
                    );
                  })
                )}
              </div>
            )}

            <div className="px-5 py-3 border-t border-slate-200/70 dark:border-emerald-300/[0.08] bg-slate-50/60 dark:bg-emerald-300/[0.02] flex items-center justify-between text-xs">
              <span className="text-slate-500 dark:text-emerald-200/55">
                PostgreSQL multi-tenant real-time feed
              </span>
              <Link
                href={
                  activeFeed === "commerce"
                    ? "/sales"
                    : activeFeed === "invoices"
                    ? "/procurement/forms/transaction/invoice-entry"
                    : "/user-access-control/reports/audit-security"
                }
                className="font-semibold text-indigo-600 dark:text-emerald-300 hover:underline inline-flex items-center gap-1"
              >
                Open full workspace
                <ArrowUpRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          </section>

          {/* Enterprise Modules Grid (RBAC Filtered) */}
          <section className="surface-card rounded-2xl p-5">
            <div className="flex items-center justify-between gap-2 mb-4">
              <div>
                <h2 className="text-sm font-semibold text-slate-900 dark:text-emerald-50">
                  Enterprise Modules
                </h2>
                <p className="text-[11.5px] text-slate-500 dark:text-emerald-100/60">
                  Production workspaces authorized for your role
                </p>
              </div>
              <span className="rounded-full bg-slate-100 dark:bg-emerald-300/[0.08] px-2.5 py-0.5 text-[10.5px] font-semibold tabular-nums text-slate-600 dark:text-emerald-200">
                {workspaceCards.length} active
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {workspaceCards.map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  className="group rounded-xl surface-subtle border border-slate-200/75 dark:border-emerald-300/[0.09] hover:border-indigo-300/90 dark:hover:border-emerald-400/40 hover:bg-white dark:hover:bg-emerald-300/[0.06] p-3.5 flex items-start justify-between gap-3 transition-all"
                >
                  <div className="flex items-start gap-3 min-w-0">
                    <span className="h-9 w-9 rounded-xl bg-white dark:bg-emerald-500/15 border border-slate-200/80 dark:border-emerald-400/25 flex items-center justify-center text-indigo-600 dark:text-emerald-300 shrink-0 group-hover:scale-105 transition-transform">
                      <item.icon className="h-4 w-4" />
                    </span>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="text-[13px] font-semibold text-slate-900 dark:text-emerald-50 truncate">
                          {item.label}
                        </span>
                        <kbd className="kbd-chip hidden sm:inline-flex shrink-0">{item.shortcut}</kbd>
                      </div>
                      <p className="text-[11px] text-slate-500 dark:text-emerald-200/60 line-clamp-2 mt-0.5">
                        {item.desc}
                      </p>
                    </div>
                  </div>
                  <ArrowUpRight className="h-4 w-4 text-slate-300 dark:text-emerald-300/40 group-hover:text-indigo-600 dark:group-hover:text-emerald-300 shrink-0 mt-0.5 transition-colors" />
                </Link>
              ))}
            </div>
          </section>
        </div>

        {/* Right 4 Columns: Security Posture & Active Device */}
        <div className="lg:col-span-4 space-y-5">
          <section className="surface-card rounded-2xl p-5 overflow-hidden bg-gradient-to-br from-white via-white to-emerald-50/40 dark:from-[#081b16] dark:via-[#081b16] dark:to-[#006A4E]/25">
            <div className="top-sheen" />
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2.5">
                <div className="h-8 w-8 rounded-lg bg-emerald-50 dark:bg-emerald-500/15 border border-emerald-200/75 dark:border-emerald-400/25 flex items-center justify-center">
                  <ShieldCheck className="h-4 w-4 text-emerald-600 dark:text-emerald-300" />
                </div>
                <div>
                  <h2 className="text-sm font-semibold text-slate-900 dark:text-emerald-50">
                    Security Posture
                  </h2>
                  <p className="text-[11px] text-slate-500 dark:text-emerald-100/60">
                    Zero-Trust defense score
                  </p>
                </div>
              </div>
              <span className="rounded-full bg-emerald-50 dark:bg-emerald-500/15 border border-emerald-200/75 dark:border-emerald-400/25 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-300">
                {securityScore >= 95 ? "Grade A+" : "Grade A"}
              </span>
            </div>

            <div className="flex items-center gap-4 pb-4 border-b border-slate-200/70 dark:border-emerald-300/[0.09]">
              <div className="relative h-24 w-24 shrink-0 flex items-center justify-center">
                <svg className="h-24 w-24 -rotate-90" viewBox="0 0 92 92">
                  <circle
                    cx="46"
                    cy="46"
                    r={ringRadius}
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="7"
                    className="text-slate-200/80 dark:text-emerald-950"
                  />
                  <motion.circle
                    cx="46"
                    cy="46"
                    r={ringRadius}
                    fill="none"
                    stroke="url(#postureGrad)"
                    strokeWidth="7"
                    strokeLinecap="round"
                    strokeDasharray={ringCircumference}
                    initial={false}
                    animate={{ strokeDashoffset: ringOffset }}
                    transition={{ duration: 0.9, ease: EASE_CURVE }}
                  />
                  <defs>
                    <linearGradient id="postureGrad" x1="0%" y1="0%" x2="100%" y2="0%">
                      <stop offset="0%" stopColor="#10b981" />
                      <stop offset="100%" stopColor="#14b8a6" />
                    </linearGradient>
                  </defs>
                </svg>
                <div className="absolute text-center">
                  <div className="text-lg font-bold tabular-nums text-slate-900 dark:text-emerald-50 leading-none">
                    {securityScore}%
                  </div>
                  <div className="text-[9.5px] font-semibold uppercase tracking-wider text-emerald-600 dark:text-emerald-300 mt-1">
                    Optimal
                  </div>
                </div>
              </div>

              <div className="space-y-1.5 text-xs">
                <div className="font-semibold text-slate-900 dark:text-emerald-50">
                  Enterprise IAM Enforced
                </div>
                <p className="text-[11.5px] text-slate-500 dark:text-emerald-100/65 leading-relaxed">
                  Argon2id hashing, RBAC/ABAC isolation, SoD guard &amp; SHA-256 hash-chained audit logs active.
                </p>
              </div>
            </div>

            <div className="mt-3.5 space-y-2 text-xs">
              {[
                { icon: Lock, label: "Argon2id + Lockout Guard" },
                { icon: KeyRound, label: "TOTP & Email OTP MFA" },
                { icon: Fingerprint, label: "Device Fingerprint Binding" },
                { icon: ShieldCheck, label: "SHA-256 Append-Only Audit" },
              ].map((item) => (
                <div
                  key={item.label}
                  className="flex items-center justify-between gap-2 rounded-xl px-2.5 py-2 surface-subtle"
                >
                  <span className="flex items-center gap-2.5 font-medium text-slate-700 dark:text-emerald-100/90">
                    <item.icon className="h-3.5 w-3.5 text-indigo-500 dark:text-emerald-300 shrink-0" />
                    {item.label}
                  </span>
                  <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500 dark:text-emerald-400 shrink-0" />
                </div>
              ))}
            </div>
          </section>

          {/* Current Session Endpoint Card */}
          <section className="surface-card rounded-2xl p-5 space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="h-8 w-8 rounded-lg bg-indigo-50 dark:bg-emerald-500/15 border border-indigo-200/75 dark:border-emerald-400/25 flex items-center justify-center text-indigo-600 dark:text-emerald-300">
                  <DeviceIcon os={session?.os} className="h-4 w-4" />
                </div>
                <div>
                  <h2 className="text-sm font-semibold text-slate-900 dark:text-emerald-50">
                    Active Session
                  </h2>
                  <p className="text-[11px] text-slate-500 dark:text-emerald-100/60">
                    {session?.device_name || "Current browser"}
                  </p>
                </div>
              </div>
              <span className="rounded-full bg-emerald-50 dark:bg-emerald-500/15 border border-emerald-200/75 dark:border-emerald-400/25 px-2 py-0.5 text-[10px] font-semibold text-emerald-700 dark:text-emerald-300">
                {trustedCount} Trusted
              </span>
            </div>

            {session?.device_fingerprint && (
              <div className="rounded-xl surface-subtle px-3 py-2.5 flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 dark:text-emerald-200/50">
                    Device Fingerprint
                  </div>
                  <div className="font-mono text-[11px] text-slate-700 dark:text-emerald-100 truncate mt-0.5">
                    {session.device_fingerprint}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={handleCopyFingerprint}
                  className="p-1.5 rounded-lg text-slate-400 hover:text-indigo-600 dark:hover:text-emerald-300 hover:bg-slate-200/60 dark:hover:bg-emerald-300/[0.08] transition shrink-0"
                  aria-label="Copy device fingerprint"
                >
                  {copiedFp ? (
                    <Check className="h-3.5 w-3.5 text-emerald-500" />
                  ) : (
                    <Copy className="h-3.5 w-3.5" />
                  )}
                </button>
              </div>
            )}

            <div className="grid grid-cols-2 gap-2">
              <Link
                href="/settings"
                className="flex items-center justify-center gap-1.5 rounded-xl surface-subtle hover:border-indigo-300 dark:hover:border-emerald-400/35 px-3 py-2 text-xs font-semibold text-slate-700 dark:text-emerald-100 transition"
              >
                <Settings className="h-3.5 w-3.5 text-indigo-500 dark:text-emerald-300" />
                My Devices
              </Link>
              <Link
                href="/chat"
                className="flex items-center justify-center gap-1.5 rounded-xl surface-subtle hover:border-indigo-300 dark:hover:border-emerald-400/35 px-3 py-2 text-xs font-semibold text-slate-700 dark:text-emerald-100 transition"
              >
                <MessageSquare className="h-3.5 w-3.5 text-indigo-500 dark:text-emerald-300" />
                Team Chat
              </Link>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
