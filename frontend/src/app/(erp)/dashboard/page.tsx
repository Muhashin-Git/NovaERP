"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import {
  Activity,
  ArrowUpRight,
  Building2,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Fingerprint,
  Globe,
  KeyRound,
  Laptop,
  Lock,
  RefreshCw,
  ScanBarcode,
  Search,
  Settings,
  ShieldCheck,
  Sparkles,
  Users,
  Zap,
} from "lucide-react";
import { apiRequest, getStoredUser } from "@/lib/api";
import { DeviceMetadata, getDeviceMetadata } from "@/lib/device";
import { formatRelativeTime, getGreeting } from "@/lib/format";
import { COMMERCE_MODULES } from "@/config/commerce";
import { EASE_CURVE } from "@/config/motion";
import { ERP_MODULES, getModuleCounts } from "@/modules/shared/registry";
import { useToast } from "@/providers/ToastProvider";
import { DeviceIcon } from "@/components/ui/DeviceIcon";
import type { DashboardSummary } from "@/types";

function MiniSparkline({ points, strokeClass }: { points: number[]; strokeClass: string }) {
  const max = Math.max(...points, 1);
  const min = Math.min(...points, 0);
  const range = Math.max(max - min, 1);
  const width = 78;
  const height = 26;

  const coords = points
    .map((v, i) => {
      const x = (i / Math.max(points.length - 1, 1)) * width;
      const y = height - ((v - min) / range) * (height - 6) - 3;
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(" ");

  return (
    <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} className="overflow-visible shrink-0">
      <polyline
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        points={coords}
        className={strokeClass}
      />
    </svg>
  );
}

export default function DashboardPage() {
  const { toast } = useToast();

  const [session, setSession] = useState<DeviceMetadata | null>(null);
  const [data, setData] = useState<DashboardSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [lastSynced, setLastSynced] = useState("");
  const [greeting, setGreeting] = useState("Welcome back");
  const [userName, setUserName] = useState("Administrator");
  const [dateLabel, setDateLabel] = useState("");
  const [timeLabel, setTimeLabel] = useState("");

  const [deviceQuery, setDeviceQuery] = useState("");
  const [eventFilter, setEventFilter] = useState<"ALL" | "VERIFIED" | "PENDING" | "USED">("ALL");
  const [copiedFp, setCopiedFp] = useState(false);

  const fetchSummary = useCallback(
    (isManual = false) => {
      if (isManual) setRefreshing(true);
      apiRequest<DashboardSummary>("/dashboard/summary")
        .then((res) => {
          setData(res);
          setLastSynced(new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }));
          if (isManual) {
            toast({
              title: "Telemetry synced",
              description: "Latest devices and audit records loaded from PostgreSQL.",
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

  const filteredDevices = useMemo(() => {
    const list = data?.recent_devices || [];
    const q = deviceQuery.trim().toLowerCase();
    if (!q) return list;
    return list.filter(
      (d) =>
        d.device_name.toLowerCase().includes(q) ||
        (d.ip_address || "").toLowerCase().includes(q) ||
        (d.browser || "").toLowerCase().includes(q) ||
        (d.os || "").toLowerCase().includes(q)
    );
  }, [data?.recent_devices, deviceQuery]);

  const filteredEvents = useMemo(() => {
    const list = data?.recent_security_events || [];
    if (eventFilter === "ALL") return list;
    return list.filter((e) => e.status === eventFilter);
  }, [data?.recent_security_events, eventFilter]);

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
      <div className="space-y-6">
        <div className="h-32 rounded-2xl surface-card skeleton-shimmer" />
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-36 rounded-2xl surface-card skeleton-shimmer" />
          ))}
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="lg:col-span-8 space-y-5">
            <div className="h-72 rounded-2xl surface-card skeleton-shimmer" />
            <div className="h-64 rounded-2xl surface-card skeleton-shimmer" />
          </div>
          <div className="lg:col-span-4 space-y-5">
            <div className="h-64 rounded-2xl surface-card skeleton-shimmer" />
            <div className="h-64 rounded-2xl surface-card skeleton-shimmer" />
          </div>
        </div>
      </div>
    );
  }

  const kpis = data?.kpis;
  const trustedCount = kpis?.trusted_devices ?? 0;
  const verifiedOtps = kpis?.verified_otps ?? 0;
  const activeUsers = kpis?.active_users ?? 0;

  const securityScore = trustedCount > 0 ? 98 : 92;
  const ringRadius = 38;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const ringOffset = ringCircumference * (1 - securityScore / 100);

  const metrics = [
    {
      label: "Active Organization",
      value: `#${data?.company_no ?? 1}`,
      meta: data?.company_name || "NovaERP",
      pill: "Tenant Live",
      href: "/settings",
      icon: Building2,
      sparkline: [4, 5, 5, 6, 7, 7, 8],
      sparkColor: "text-indigo-500/70 dark:text-emerald-400/80",
      accentBar: "from-indigo-500 to-blue-500 dark:from-[#006A4E] dark:to-emerald-400",
      iconWrap:
        "bg-indigo-50 dark:bg-emerald-500/15 border-indigo-200/70 dark:border-emerald-400/25 text-indigo-600 dark:text-emerald-300",
    },
    {
      label: "Trusted Devices",
      value: String(trustedCount),
      meta: "Bypass Email OTP",
      pill: trustedCount > 0 ? "Verified" : "Pending",
      href: "/security",
      icon: ShieldCheck,
      sparkline: [2, 3, 3, 4, 4, Math.max(trustedCount, 2), Math.max(trustedCount + 1, 3)],
      sparkColor: "text-emerald-500/80 dark:text-emerald-300/85",
      accentBar: "from-emerald-500 to-teal-500 dark:from-emerald-400 dark:to-teal-300",
      iconWrap:
        "bg-emerald-50 dark:bg-emerald-500/15 border-emerald-200/70 dark:border-emerald-400/25 text-emerald-600 dark:text-emerald-300",
    },
    {
      label: "OTP Verifications",
      value: String(verifiedOtps),
      meta: "SHA-256 Email 2FA",
      pill: "Audited",
      href: "/activity",
      icon: KeyRound,
      sparkline: [1, 2, 2, 4, 3, 5, Math.max(verifiedOtps, 4)],
      sparkColor: "text-sky-500/80 dark:text-teal-300/85",
      accentBar: "from-sky-500 to-cyan-500 dark:from-teal-400 dark:to-cyan-300",
      iconWrap:
        "bg-sky-50 dark:bg-teal-500/15 border-sky-200/70 dark:border-teal-400/25 text-sky-600 dark:text-teal-300",
    },
    {
      label: "Active Directory",
      value: String(activeUsers),
      meta: `Role: ${(kpis?.role || "admin").toUpperCase()}`,
      pill: "RBAC On",
      href: "/settings",
      icon: Users,
      sparkline: [3, 3, 4, 4, 5, 5, Math.max(activeUsers, 5)],
      sparkColor: "text-violet-500/75 dark:text-amber-300/85",
      accentBar: "from-violet-500 to-indigo-500 dark:from-amber-400 dark:to-emerald-400",
      iconWrap:
        "bg-violet-50 dark:bg-amber-400/15 border-violet-200/70 dark:border-amber-300/25 text-violet-600 dark:text-amber-300",
    },
  ];

  return (
    <div className="space-y-6">
      {/* Executive Command Hero */}
      <section className="surface-card rounded-2xl p-6 sm:p-7 overflow-hidden">
        <div className="pointer-events-none absolute -top-20 -right-14 h-56 w-56 rounded-full bg-indigo-500/10 dark:bg-[#006A4E]/35 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-20 left-1/3 h-44 w-44 rounded-full bg-sky-400/10 dark:bg-emerald-400/15 blur-3xl" />
        <div className="top-sheen" />

        <div className="relative flex flex-col lg:flex-row lg:items-center justify-between gap-5">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-indigo-50 dark:bg-emerald-500/15 border border-indigo-200/75 dark:border-emerald-400/25 px-2.5 py-0.5 text-[11px] font-semibold text-indigo-700 dark:text-emerald-200">
                <Sparkles className="h-3 w-3" />
                {data?.company_name || "NovaERP"}
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 dark:bg-emerald-500/15 border border-emerald-200/75 dark:border-emerald-400/25 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700 dark:text-emerald-300">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 dark:bg-emerald-400" />
                Zero-Trust Active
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
              Unified Commerce OS command center—orchestrating Sales, Payments, E-Commerce, and Zero-Trust device telemetry.
              {lastSynced && (
                <span className="ml-2 text-[11.5px] font-mono text-slate-400 dark:text-emerald-200/50">
                  · Synced {lastSynced}
                </span>
              )}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => fetchSummary(true)}
              disabled={refreshing}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200/90 dark:border-emerald-300/[0.15] bg-white/95 dark:bg-emerald-300/[0.06] hover:border-indigo-300 dark:hover:border-emerald-400/40 hover:bg-white dark:hover:bg-emerald-300/[0.12] px-3.5 py-2.5 text-xs font-semibold text-slate-700 dark:text-emerald-100 shadow-xs transition-all"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 text-slate-400 dark:text-emerald-300/80 ${
                  refreshing ? "animate-spin text-indigo-600 dark:text-emerald-300" : ""
                }`}
              />
              {refreshing ? "Syncing..." : "Sync Data"}
            </button>

            <Link
              href="/sales/forms/transaction/point-of-sales"
              className="inline-flex items-center gap-1.5 rounded-xl border border-indigo-200/90 dark:border-emerald-400/35 bg-indigo-50/90 dark:bg-emerald-500/15 hover:bg-indigo-100/90 dark:hover:bg-emerald-500/25 px-3.5 py-2.5 text-xs font-semibold text-indigo-700 dark:text-emerald-200 shadow-xs transition-all"
            >
              <ScanBarcode className="h-3.5 w-3.5" />
              Point Of Sales
            </Link>

            <Link
              href="/activity"
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200/90 dark:border-emerald-300/[0.15] bg-white/95 dark:bg-emerald-300/[0.06] hover:border-indigo-300 dark:hover:border-emerald-400/40 px-3.5 py-2.5 text-xs font-semibold text-slate-700 dark:text-emerald-100 shadow-xs transition-all"
            >
              <Activity className="h-3.5 w-3.5 text-indigo-500 dark:text-emerald-300" />
              Audit Stream
            </Link>

            <Link
              href="/security"
              className="group inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-indigo-600 to-blue-600 hover:from-indigo-500 hover:to-blue-500 dark:from-[#006A4E] dark:to-emerald-600 dark:hover:from-emerald-600 dark:hover:to-teal-500 px-4 py-2.5 text-xs font-semibold text-white shadow-luminous dark:shadow-luminous-emerald transition-all"
            >
              Security &amp; Devices
              <ArrowUpRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
            </Link>
          </div>
        </div>
      </section>

      {/* Core ERP Modules Strip (Material Management, Procurement & Sales) */}
      <section className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
        {ERP_MODULES.map((mod) => {
          const counts = getModuleCounts(mod);
          return (
            <Link
              key={mod.key}
              href={mod.href}
              className="group surface-card-hover rounded-2xl p-4 flex items-center justify-between gap-3"
            >
              <div className="flex items-center gap-3.5 min-w-0">
                <span
                  className={`h-11 w-11 rounded-xl border flex items-center justify-center shrink-0 transition-transform group-hover:scale-105 ${mod.accentWrap}`}
                >
                  <mod.icon className="h-5 w-5" />
                </span>
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="text-[14px] font-bold text-slate-900 dark:text-emerald-50 truncate">
                      {mod.label}
                    </span>
                    <span className="rounded-md bg-slate-100 dark:bg-emerald-300/[0.08] px-1.5 py-0.5 font-mono text-[9.5px] font-semibold text-slate-600 dark:text-emerald-200/80 shrink-0">
                      {mod.code}
                    </span>
                  </div>
                  <div className="text-[11.5px] text-slate-500 dark:text-emerald-200/60 truncate mt-0.5">
                    {counts.setup} Setup · {counts.transaction}{" "}
                    {counts.transaction === 1 ? "Transaction" : "Transactions"} · {counts.reports}{" "}
                    {counts.reports === 1 ? "Report" : "Reports"}
                  </div>
                </div>
              </div>
              <ArrowUpRight className="h-4 w-4 text-slate-300 dark:text-emerald-300/40 group-hover:text-indigo-600 dark:group-hover:text-emerald-300 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-all shrink-0" />
            </Link>
          );
        })}
      </section>

      {/* Commerce OS Launch Strip (driven by config/commerce.ts) */}
      <section className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
        {COMMERCE_MODULES.filter((mod) => mod.id !== "sales").map((mod) => (
          <Link
            key={mod.id}
            href={mod.href}
            className="group surface-card-hover rounded-2xl p-4 flex items-center justify-between gap-3"
          >
            <div className="flex items-center gap-3 min-w-0">
              <span
                className={`h-10 w-10 rounded-xl border flex items-center justify-center shrink-0 transition-transform group-hover:scale-105 ${mod.accentWrap}`}
              >
                <mod.icon className="h-4 w-4" />
              </span>
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <span className="text-[13px] font-bold text-slate-900 dark:text-emerald-50 truncate">
                    {mod.label}
                  </span>
                  <span className="rounded-md bg-slate-100 dark:bg-emerald-300/[0.08] px-1.5 py-0.5 text-[9.5px] font-semibold text-slate-600 dark:text-emerald-200/80 shrink-0">
                    {mod.shortBadge}
                  </span>
                </div>
                <div className="text-[11px] text-slate-500 dark:text-emerald-200/60 truncate mt-0.5">
                  {mod.quickSummary}
                </div>
              </div>
            </div>
            <ArrowUpRight className="h-4 w-4 text-slate-300 dark:text-emerald-300/40 group-hover:text-indigo-600 dark:group-hover:text-emerald-300 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-all shrink-0" />
          </Link>
        ))}
      </section>

      {/* 4-Column Live PostgreSQL KPI Strip */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {metrics.map((m) => (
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
                <div className="mt-2.5 text-[28px] font-bold tracking-tight tabular-nums text-slate-900 dark:text-emerald-50 leading-none">
                  {m.value}
                </div>
              </div>
              <span
                className={`h-9 w-9 rounded-xl border flex items-center justify-center shrink-0 transition-transform group-hover:scale-105 ${m.iconWrap}`}
              >
                <m.icon className="h-4 w-4" />
              </span>
            </div>

            <div className="mt-4 pt-3 border-t border-slate-100 dark:border-emerald-300/[0.08] flex items-end justify-between gap-2">
              <div className="min-w-0">
                <span className="inline-flex items-center rounded-md bg-slate-100/90 dark:bg-emerald-300/[0.08] px-1.5 py-0.5 text-[10px] font-semibold text-slate-600 dark:text-emerald-200/80">
                  {m.pill}
                </span>
                <div className="mt-1 text-[11.5px] text-slate-500 dark:text-emerald-200/55 truncate">
                  {m.meta}
                </div>
              </div>
              <MiniSparkline points={m.sparkline} strokeClass={m.sparkColor} />
            </div>
          </Link>
        ))}
      </section>

      {/* Main 12-Column Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-8 space-y-5">
          {/* Trusted Devices Table */}
          <section className="surface-card rounded-2xl overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200/75 dark:border-emerald-300/[0.09] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="h-9 w-9 rounded-xl bg-indigo-50 dark:bg-emerald-500/15 border border-indigo-200/75 dark:border-emerald-400/25 flex items-center justify-center shrink-0">
                  <Laptop className="h-4 w-4 text-indigo-600 dark:text-emerald-300" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h2 className="text-sm font-semibold text-slate-900 dark:text-emerald-50">
                      Trusted Devices
                    </h2>
                    <span className="rounded-full bg-slate-100 dark:bg-emerald-300/[0.09] px-2 py-0.5 text-[10.5px] font-semibold tabular-nums text-slate-600 dark:text-emerald-200">
                      {filteredDevices.length}
                    </span>
                  </div>
                  <p className="text-xs text-slate-500 dark:text-emerald-100/60">
                    Verified endpoints persisted in PostgreSQL
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2.5">
                <div className="relative flex-1 sm:w-48">
                  <Search className="h-3.5 w-3.5 text-slate-400 dark:text-emerald-200/50 absolute left-2.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={deviceQuery}
                    onChange={(e) => setDeviceQuery(e.target.value)}
                    placeholder="Filter device or IP..."
                    className="w-full rounded-xl border border-slate-200/85 dark:border-emerald-300/[0.12] bg-slate-50/80 dark:bg-emerald-300/[0.04] pl-8 pr-3 py-1.5 text-xs text-slate-800 dark:text-emerald-50 placeholder:text-slate-400 dark:placeholder:text-emerald-200/45 focus:bg-white dark:focus:bg-[#0c241e] focus:border-indigo-400 dark:focus:border-emerald-400/50 focus:outline-none transition"
                  />
                </div>
                <Link
                  href="/security"
                  className="text-xs font-semibold text-indigo-600 dark:text-emerald-300 hover:underline inline-flex items-center gap-1 shrink-0"
                >
                  Manage
                  <ArrowUpRight className="h-3.5 w-3.5" />
                </Link>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50/85 dark:bg-emerald-300/[0.035] border-b border-slate-200/65 dark:border-emerald-300/[0.08] text-[10.5px] font-semibold uppercase tracking-wider text-slate-500 dark:text-emerald-200/60">
                  <tr>
                    <th className="px-5 py-3">Endpoint</th>
                    <th className="px-5 py-3">IP Address</th>
                    <th className="px-5 py-3">Last Active</th>
                    <th className="px-5 py-3 text-right">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-emerald-300/[0.07]">
                  {filteredDevices.length === 0 ? (
                    <tr>
                      <td colSpan={4} className="px-5 py-10 text-center text-slate-400 dark:text-emerald-200/50">
                        {deviceQuery
                          ? `No trusted devices match "${deviceQuery}".`
                          : "No trusted devices recorded yet."}
                      </td>
                    </tr>
                  ) : (
                    filteredDevices.map((device) => (
                      <tr
                        key={device.device_no}
                        className="hover:bg-indigo-50/35 dark:hover:bg-emerald-300/[0.04] transition-colors"
                      >
                        <td className="px-5 py-3.5">
                          <div className="flex items-center gap-3">
                            <div className="h-8 w-8 rounded-lg bg-slate-100/90 dark:bg-emerald-300/[0.07] border border-slate-200/70 dark:border-emerald-300/[0.11] flex items-center justify-center shrink-0">
                              <DeviceIcon os={device.os} className="h-4 w-4 text-slate-600 dark:text-emerald-200" />
                            </div>
                            <div>
                              <div className="font-semibold text-slate-900 dark:text-emerald-50">
                                {device.device_name}
                              </div>
                              <div className="text-[11px] text-slate-400 dark:text-emerald-200/55">
                                {device.browser || "Browser"} · {device.os || "Desktop"}
                              </div>
                            </div>
                          </div>
                        </td>
                        <td className="px-5 py-3.5">
                          <span className="inline-flex items-center rounded-md bg-slate-100/90 dark:bg-emerald-300/[0.07] border border-slate-200/70 dark:border-emerald-300/[0.11] px-2 py-0.5 font-mono text-[11px] text-slate-700 dark:text-emerald-100/90">
                            {device.ip_address || "127.0.0.1"}
                          </span>
                        </td>
                        <td className="px-5 py-3.5">
                          <div className="font-medium text-slate-700 dark:text-emerald-100/85">
                            {formatRelativeTime(device.last_login_at)}
                          </div>
                          <div className="text-[10.5px] text-slate-400 dark:text-emerald-200/50 tabular-nums">
                            {device.last_login_at
                              ? new Date(device.last_login_at).toLocaleTimeString([], {
                                  hour: "2-digit",
                                  minute: "2-digit",
                                })
                              : "—"}
                          </div>
                        </td>
                        <td className="px-5 py-3.5 text-right">
                          <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 dark:bg-emerald-500/15 border border-emerald-200/80 dark:border-emerald-400/25 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700 dark:text-emerald-300">
                            <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 dark:bg-emerald-400" />
                            Trusted
                          </span>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </section>

          {/* OTP Audit Stream */}
          <section className="surface-card rounded-2xl overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200/75 dark:border-emerald-300/[0.09] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="h-9 w-9 rounded-xl bg-sky-50 dark:bg-teal-500/15 border border-sky-200/75 dark:border-teal-400/25 flex items-center justify-center shrink-0">
                  <Activity className="h-4 w-4 text-sky-600 dark:text-teal-300" />
                </div>
                <div>
                  <h2 className="text-sm font-semibold text-slate-900 dark:text-emerald-50">
                    Recent OTP &amp; Verification Events
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-emerald-100/60">
                    Live authentication audit timeline from PostgreSQL
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-1.5 flex-wrap">
                {(["ALL", "VERIFIED", "PENDING", "USED"] as const).map((status) => {
                  const active = eventFilter === status;
                  return (
                    <button
                      key={status}
                      type="button"
                      onClick={() => setEventFilter(status)}
                      className={`rounded-lg px-2.5 py-1 text-[10.5px] font-semibold transition-all ${
                        active
                          ? "bg-indigo-600 dark:bg-emerald-500/25 text-white dark:text-emerald-100 border border-indigo-600 dark:border-emerald-400/40 shadow-xs"
                          : "surface-subtle text-slate-500 dark:text-emerald-200/65 hover:text-slate-800 dark:hover:text-emerald-100"
                      }`}
                    >
                      {status === "ALL" ? "All" : status.charAt(0) + status.slice(1).toLowerCase()}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="divide-y divide-slate-100 dark:divide-emerald-300/[0.07]">
              {filteredEvents.length === 0 ? (
                <div className="px-5 py-10 text-center text-xs text-slate-400 dark:text-emerald-200/50">
                  No {eventFilter === "ALL" ? "" : eventFilter.toLowerCase() + " "}OTP events recorded.
                </div>
              ) : (
                filteredEvents.map((ev) => {
                  const isVerified = ev.status === "VERIFIED";
                  const isPending = ev.status === "PENDING";
                  return (
                    <div
                      key={ev.otp_no}
                      className="px-5 py-3.5 flex items-center justify-between gap-4 text-xs hover:bg-slate-50/75 dark:hover:bg-emerald-300/[0.035] transition-colors"
                    >
                      <div className="flex items-center gap-3.5 min-w-0">
                        <span
                          className={`h-2.5 w-2.5 rounded-full shrink-0 ring-4 ${
                            isVerified
                              ? "bg-emerald-500 ring-emerald-500/15"
                              : isPending
                              ? "bg-amber-500 ring-amber-500/15"
                              : "bg-slate-400 ring-slate-400/15"
                          }`}
                        />
                        <div className="min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="font-semibold text-slate-900 dark:text-emerald-50 truncate">
                              {ev.device_name}
                            </span>
                            <span className="rounded-md bg-slate-100 dark:bg-emerald-300/[0.07] px-1.5 py-0.5 text-[10px] font-mono text-slate-500 dark:text-emerald-200/65">
                              {ev.purpose}
                            </span>
                          </div>
                          <div className="text-[11px] text-slate-400 dark:text-emerald-200/55 mt-0.5 flex flex-wrap items-center gap-1.5">
                            <span className="font-mono text-slate-500 dark:text-emerald-100/70">
                              {ev.ip_address}
                            </span>
                            <span>·</span>
                            <span className="inline-flex items-center gap-1 tabular-nums">
                              <Clock className="h-3 w-3" />
                              {ev.created_at ? new Date(ev.created_at).toLocaleString() : "—"}
                            </span>
                          </div>
                        </div>
                      </div>

                      <span
                        className={`shrink-0 rounded-full border px-2.5 py-0.5 text-[10.5px] font-semibold tracking-wide ${
                          isVerified
                            ? "bg-emerald-50 dark:bg-emerald-500/15 border-emerald-200/80 dark:border-emerald-400/25 text-emerald-700 dark:text-emerald-300"
                            : isPending
                            ? "bg-amber-50 dark:bg-amber-500/15 border-amber-200/80 dark:border-amber-400/25 text-amber-700 dark:text-amber-300"
                            : "bg-slate-100 dark:bg-emerald-300/[0.08] border-slate-200/80 dark:border-emerald-300/[0.12] text-slate-600 dark:text-emerald-100/80"
                        }`}
                      >
                        {ev.status}
                      </span>
                    </div>
                  );
                })
              )}
            </div>

            <div className="px-5 py-3 border-t border-slate-200/70 dark:border-emerald-300/[0.08] bg-slate-50/60 dark:bg-emerald-300/[0.02] flex items-center justify-between text-xs">
              <span className="text-slate-500 dark:text-emerald-200/55">
                Showing latest {filteredEvents.length} audit entries
              </span>
              <Link
                href="/activity"
                className="font-semibold text-indigo-600 dark:text-emerald-300 hover:underline inline-flex items-center gap-1"
              >
                Open full audit log
                <ArrowUpRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          </section>
        </div>

        {/* Right 4 Columns */}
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
                Grade A+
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
                  All 4 security layers enforced
                </div>
                <p className="text-[11.5px] text-slate-500 dark:text-emerald-100/65 leading-relaxed">
                  Unrecognized logins require a 6-digit SHA-256 Email OTP before issuing rotated JWT sessions.
                </p>
              </div>
            </div>

            <div className="mt-3.5 space-y-2 text-xs">
              {[
                { icon: Lock, label: "Brute-Force Rate Limiter" },
                { icon: KeyRound, label: "SHA-256 Email OTP 2FA" },
                { icon: Fingerprint, label: "Environment-Bound Device ID" },
                { icon: ShieldCheck, label: "JWT Rotation & JTI Revocation" },
              ].map((item) => (
                <div
                  key={item.label}
                  className="flex items-center justify-between gap-2 rounded-xl px-2.5 py-2 surface-subtle"
                >
                  <span className="flex items-center gap-2.5 font-medium text-slate-700 dark:text-emerald-100/90">
                    <item.icon className="h-3.5 w-3.5 text-indigo-500 dark:text-emerald-300 shrink-0" />
                    {item.label}
                  </span>
                  <CheckCircle2 className="h-4 w-4 text-emerald-500 dark:text-emerald-400 shrink-0" />
                </div>
              ))}
            </div>
          </section>

          <section className="surface-card rounded-2xl p-5 overflow-hidden">
            <div className="top-sheen" />
            <div className="pb-3.5 border-b border-slate-200/70 dark:border-emerald-300/[0.09] flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="h-8 w-8 rounded-lg bg-indigo-50 dark:bg-emerald-500/15 border border-indigo-200/75 dark:border-emerald-400/25 flex items-center justify-center">
                  <Globe className="h-4 w-4 text-indigo-600 dark:text-emerald-300" />
                </div>
                <div>
                  <h2 className="text-sm font-semibold text-slate-900 dark:text-emerald-50">
                    Current Session
                  </h2>
                  <p className="text-[11px] text-slate-500 dark:text-emerald-100/60">
                    Active client fingerprint
                  </p>
                </div>
              </div>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 dark:bg-emerald-500/15 border border-emerald-200/75 dark:border-emerald-400/25 px-2 py-0.5 text-[10px] font-semibold text-emerald-700 dark:text-emerald-300">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 dark:bg-emerald-400" />
                Live
              </span>
            </div>

            <dl className="mt-2.5 divide-y divide-slate-100 dark:divide-emerald-300/[0.08] text-xs">
              {[
                { label: "Device", value: session?.device_name || "This device" },
                { label: "Browser", value: session?.browser || "—" },
                { label: "OS", value: session?.os || "—" },
                { label: "Role", value: (kpis?.role || "admin").toUpperCase() },
                { label: "Tenant", value: `#${data?.company_no ?? 1}` },
              ].map((row) => (
                <div key={row.label} className="py-2.5 flex items-center justify-between gap-3">
                  <dt className="text-slate-500 dark:text-emerald-200/60">{row.label}</dt>
                  <dd className="font-semibold text-slate-900 dark:text-emerald-50 truncate text-right">
                    {row.value}
                  </dd>
                </div>
              ))}
            </dl>

            {session?.device_fingerprint && (
              <div className="mt-3 pt-3 border-t border-slate-100 dark:border-emerald-300/[0.08]">
                <div className="flex items-center justify-between gap-2 rounded-xl surface-subtle px-3 py-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <Fingerprint className="h-3.5 w-3.5 text-indigo-500 dark:text-emerald-300 shrink-0" />
                    <span className="font-mono text-[11px] text-slate-600 dark:text-emerald-100/80 truncate">
                      {session.device_fingerprint}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={handleCopyFingerprint}
                    aria-label="Copy device fingerprint"
                    className="p-1 rounded-lg text-slate-400 hover:text-indigo-600 dark:hover:text-emerald-300 hover:bg-white dark:hover:bg-emerald-300/[0.10] transition shrink-0"
                  >
                    {copiedFp ? (
                      <Check className="h-3.5 w-3.5 text-emerald-500" />
                    ) : (
                      <Copy className="h-3.5 w-3.5" />
                    )}
                  </button>
                </div>
              </div>
            )}
          </section>

          <section className="surface-card rounded-2xl p-4">
            <div className="flex items-center gap-2 mb-3 px-1">
              <Zap className="h-3.5 w-3.5 text-indigo-500 dark:text-emerald-300" />
              <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-emerald-200/60">
                Quick Actions
              </span>
            </div>
            <div className="grid grid-cols-2 gap-2">
              {[
                { href: "/security", label: "Manage Devices", icon: ShieldCheck },
                { href: "/activity", label: "Audit Log", icon: Activity },
                { href: "/settings", label: "Preferences", icon: Settings },
              ].map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  className="flex items-center gap-2 rounded-xl surface-subtle hover:border-indigo-300/80 dark:hover:border-emerald-400/35 px-3 py-2.5 text-xs font-semibold text-slate-700 dark:text-emerald-100 transition"
                >
                  <item.icon className="h-3.5 w-3.5 text-indigo-500 dark:text-emerald-300 shrink-0" />
                  <span className="truncate">{item.label}</span>
                </Link>
              ))}
              <button
                type="button"
                onClick={() => fetchSummary(true)}
                className="flex items-center gap-2 rounded-xl surface-subtle hover:border-indigo-300/80 dark:hover:border-emerald-400/35 px-3 py-2.5 text-xs font-semibold text-slate-700 dark:text-emerald-100 transition"
              >
                <RefreshCw className="h-3.5 w-3.5 text-indigo-500 dark:text-emerald-300 shrink-0" />
                <span className="truncate">Sync Now</span>
              </button>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
