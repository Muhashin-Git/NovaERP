"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import {
  Activity,
  ArrowUpRight,
  Building2,
  CheckCircle2,
  Clock,
  Fingerprint,
  Globe,
  KeyRound,
  Laptop,
  Lock,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Users,
} from "lucide-react";
import { apiRequest, getStoredUser } from "@/lib/api";
import { DeviceMetadata, getDeviceMetadata } from "@/lib/device";

interface DashboardSummary {
  company_name: string;
  company_no: number;
  kpis: {
    active_users: number;
    trusted_devices: number;
    verified_otps: number;
    role: string;
  };
  recent_devices: Array<{
    device_no: number;
    device_name: string;
    browser?: string;
    os?: string;
    ip_address?: string;
    last_login_at?: string;
  }>;
  recent_security_events: Array<{
    otp_no: number;
    purpose: string;
    device_name: string;
    ip_address: string;
    status: string;
    created_at?: string;
  }>;
}

const easeCurve = [0.22, 1, 0.36, 1] as const;

function getGreeting(hour: number): string {
  if (hour < 12) return "Good morning";
  if (hour < 17) return "Good afternoon";
  return "Good evening";
}

export default function DashboardPage() {
  const [session, setSession] = useState<DeviceMetadata | null>(null);
  const [data, setData] = useState<DashboardSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [greeting, setGreeting] = useState("Welcome back");
  const [userName, setUserName] = useState("Administrator");
  const [dateLabel, setDateLabel] = useState("");

  const fetchSummary = useCallback((isManual = false) => {
    if (isManual) setRefreshing(true);
    apiRequest<DashboardSummary>("/dashboard/summary")
      .then(setData)
      .catch(console.error)
      .finally(() => {
        setLoading(false);
        setRefreshing(false);
      });
  }, []);

  useEffect(() => {
    const user = getStoredUser<{ full_name?: string }>();
    setSession(getDeviceMetadata());

    const d = new Date();
    setGreeting(getGreeting(d.getHours()));
    setUserName(user?.full_name || "Administrator");
    setDateLabel(
      d.toLocaleDateString([], {
        weekday: "long",
        month: "short",
        day: "numeric",
      })
    );
    fetchSummary(false);
  }, [fetchSummary]);

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="h-28 rounded-2xl bg-white/70 dark:bg-emerald-300/[0.05] border border-slate-200/60 dark:border-emerald-300/[0.09] animate-pulse" />
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((i) => (
            <div
              key={i}
              className="h-32 rounded-2xl bg-white/70 dark:bg-emerald-300/[0.05] border border-slate-200/60 dark:border-emerald-300/[0.09] animate-pulse"
            />
          ))}
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="lg:col-span-8 h-72 rounded-2xl bg-white/70 dark:bg-emerald-300/[0.05] animate-pulse" />
          <div className="lg:col-span-4 h-72 rounded-2xl bg-white/70 dark:bg-emerald-300/[0.05] animate-pulse" />
        </div>
      </div>
    );
  }

  const kpis = data?.kpis;

  const metrics = [
    {
      label: "Active Company",
      value: `#${data?.company_no ?? 1}`,
      meta: data?.company_name || "NovaERP",
      icon: Building2,
      accentBar: "from-indigo-500 to-blue-500 dark:from-[#006A4E] dark:to-emerald-400",
      iconWrap:
        "bg-indigo-50 dark:bg-emerald-500/15 border-indigo-200/70 dark:border-emerald-400/25 text-indigo-600 dark:text-emerald-300",
    },
    {
      label: "Trusted Devices",
      value: String(kpis?.trusted_devices ?? 0),
      meta: "Bypass Email OTP",
      icon: ShieldCheck,
      accentBar: "from-emerald-500 to-teal-500 dark:from-emerald-400 dark:to-teal-300",
      iconWrap:
        "bg-emerald-50 dark:bg-emerald-500/15 border-emerald-200/70 dark:border-emerald-400/25 text-emerald-600 dark:text-emerald-300",
    },
    {
      label: "OTP Verifications",
      value: String(kpis?.verified_otps ?? 0),
      meta: "Verified email codes",
      icon: KeyRound,
      accentBar: "from-sky-500 to-cyan-500 dark:from-teal-400 dark:to-cyan-300",
      iconWrap:
        "bg-sky-50 dark:bg-teal-500/15 border-sky-200/70 dark:border-teal-400/25 text-sky-600 dark:text-teal-300",
    },
    {
      label: "Active Users",
      value: String(kpis?.active_users ?? 0),
      meta: `Role: ${(kpis?.role || "admin").toUpperCase()}`,
      icon: Users,
      accentBar: "from-violet-500 to-indigo-500 dark:from-amber-400 dark:to-emerald-400",
      iconWrap:
        "bg-violet-50 dark:bg-amber-400/15 border-violet-200/70 dark:border-amber-300/25 text-violet-600 dark:text-amber-300",
    },
  ];

  return (
    <div className="space-y-6">
      {/* Luminous Hero Header */}
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.28, ease: easeCurve }}
        className="surface-card rounded-2xl p-6 overflow-hidden"
      >
        <div className="pointer-events-none absolute -top-16 -right-12 h-48 w-48 rounded-full bg-indigo-500/10 dark:bg-[#006A4E]/35 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-16 left-1/3 h-40 w-40 rounded-full bg-sky-400/10 dark:bg-emerald-400/15 blur-3xl" />
        <div className="pointer-events-none absolute inset-x-10 top-0 h-px bg-gradient-to-r from-transparent via-indigo-500/40 dark:via-emerald-400/45 to-transparent" />

        <div className="relative flex flex-col md:flex-row md:items-center justify-between gap-5">
          <div>
            <div className="flex flex-wrap items-center gap-2 mb-2">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-indigo-50 dark:bg-emerald-500/15 border border-indigo-200/70 dark:border-emerald-400/25 px-2.5 py-0.5 text-[11px] font-semibold text-indigo-700 dark:text-emerald-200">
                <Sparkles className="h-3 w-3" />
                {data?.company_name || "NovaERP"}
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 dark:bg-emerald-500/15 border border-emerald-200/70 dark:border-emerald-400/25 px-2.5 py-0.5 text-[11px] font-medium text-emerald-700 dark:text-emerald-300">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 dark:bg-emerald-400" />
                Zero-Trust Active
              </span>
              {dateLabel && (
                <span className="text-xs text-slate-400 dark:text-emerald-200/55 hidden sm:inline">
                  · {dateLabel}
                </span>
              )}
            </div>

            <h1 className="text-2xl sm:text-[26px] font-bold tracking-tight text-slate-900 dark:text-emerald-50">
              {greeting},{" "}
              <span className="bg-gradient-to-r from-indigo-600 to-sky-500 dark:from-emerald-300 dark:to-teal-300 bg-clip-text text-transparent">
                {userName}
              </span>
            </h1>
            <p className="text-[13px] text-slate-500 dark:text-emerald-100/70 mt-1">
              Live workspace telemetry, trusted devices, and authentication audit activity.
            </p>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => fetchSummary(true)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200/90 dark:border-emerald-300/[0.15] bg-white/90 dark:bg-emerald-300/[0.06] hover:border-indigo-300 dark:hover:border-emerald-400/40 hover:bg-white dark:hover:bg-emerald-300/[0.12] px-3.5 py-2 text-xs font-medium text-slate-700 dark:text-emerald-100 shadow-sm transition-all"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 text-slate-400 dark:text-emerald-300/80 ${refreshing ? "animate-spin text-indigo-500 dark:text-emerald-300" : ""}`}
              />
              Refresh
            </button>

            <Link
              href="/security"
              className="group inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-indigo-600 to-blue-600 hover:from-indigo-500 hover:to-blue-500 dark:from-[#006A4E] dark:to-emerald-600 dark:hover:from-emerald-600 dark:hover:to-teal-500 px-4 py-2 text-xs font-semibold text-white shadow-luminous dark:shadow-luminous-emerald transition-all"
            >
              Security &amp; Devices
              <ArrowUpRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
            </Link>
          </div>
        </div>
      </motion.div>

      {/* 4-Column Luminous KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {metrics.map((m, idx) => (
          <motion.div
            key={m.label}
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.28, delay: idx * 0.05, ease: easeCurve }}
            className="surface-card-hover rounded-2xl p-5 overflow-hidden group"
          >
            <div
              className={`pointer-events-none absolute inset-x-0 top-0 h-[2px] bg-gradient-to-r ${m.accentBar} opacity-75 group-hover:opacity-100 transition-opacity`}
            />
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-slate-500 dark:text-emerald-100/70">
                {m.label}
              </span>
              <span
                className={`h-9 w-9 rounded-xl border flex items-center justify-center shrink-0 transition-transform group-hover:scale-105 ${m.iconWrap}`}
              >
                <m.icon className="h-4 w-4" />
              </span>
            </div>
            <div className="mt-3 text-[28px] font-bold tracking-tight tabular-nums text-slate-900 dark:text-emerald-50 leading-none">
              {m.value}
            </div>
            <div className="mt-2 text-xs text-slate-500 dark:text-emerald-200/60 truncate">
              {m.meta}
            </div>
          </motion.div>
        ))}
      </div>

      {/* Main Real-Data Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Left Column: Trusted Devices + Real OTP Audit Log */}
        <div className="lg:col-span-8 space-y-5">
          {/* Trusted Devices Table */}
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.3, delay: 0.14, ease: easeCurve }}
            className="surface-card rounded-2xl overflow-hidden"
          >
            <div className="px-5 py-4 border-b border-slate-200/70 dark:border-emerald-300/[0.09] flex items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="h-9 w-9 rounded-xl bg-indigo-50 dark:bg-emerald-500/15 border border-indigo-200/70 dark:border-emerald-400/25 flex items-center justify-center shrink-0">
                  <Laptop className="h-4 w-4 text-indigo-600 dark:text-emerald-300" />
                </div>
                <div>
                  <h2 className="text-sm font-semibold text-slate-900 dark:text-emerald-50">
                    Trusted Devices
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-emerald-100/65">
                    Verified devices stored in PostgreSQL
                  </p>
                </div>
              </div>
              <Link
                href="/security"
                className="text-xs font-semibold text-indigo-600 dark:text-emerald-300 hover:underline inline-flex items-center gap-1"
              >
                Manage all
                <ArrowUpRight className="h-3.5 w-3.5" />
              </Link>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50/80 dark:bg-emerald-300/[0.04] border-b border-slate-200/60 dark:border-emerald-300/[0.09] text-[10.5px] font-semibold uppercase tracking-wider text-slate-500 dark:text-emerald-200/65">
                  <tr>
                    <th className="px-5 py-3">Device</th>
                    <th className="px-5 py-3">IP Address</th>
                    <th className="px-5 py-3">Last Active</th>
                    <th className="px-5 py-3 text-right">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-emerald-300/[0.08]">
                  {(data?.recent_devices || []).length === 0 ? (
                    <tr>
                      <td colSpan={4} className="px-5 py-10 text-center text-slate-400 dark:text-emerald-200/50">
                        No trusted devices recorded yet.
                      </td>
                    </tr>
                  ) : (
                    data?.recent_devices.map((device) => (
                      <tr
                        key={device.device_no}
                        className="hover:bg-indigo-50/35 dark:hover:bg-emerald-300/[0.04] transition-colors"
                      >
                        <td className="px-5 py-3.5">
                          <div className="flex items-center gap-3">
                            <div className="h-8 w-8 rounded-lg bg-slate-100 dark:bg-emerald-300/[0.08] border border-slate-200/70 dark:border-emerald-300/[0.12] flex items-center justify-center shrink-0">
                              <Laptop className="h-4 w-4 text-slate-600 dark:text-emerald-200" />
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
                          <span className="inline-flex items-center rounded-md bg-slate-100/90 dark:bg-emerald-300/[0.07] border border-slate-200/70 dark:border-emerald-300/[0.12] px-2 py-0.5 font-mono text-[11px] text-slate-700 dark:text-emerald-100/90">
                            {device.ip_address || "127.0.0.1"}
                          </span>
                        </td>
                        <td className="px-5 py-3.5 text-slate-500 dark:text-emerald-100/65 tabular-nums">
                          {device.last_login_at
                            ? new Date(device.last_login_at).toLocaleString()
                            : "—"}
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
          </motion.div>

          {/* Real Security Audit Log (from PostgreSQL app_otp_codes) */}
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.3, delay: 0.2, ease: easeCurve }}
            className="surface-card rounded-2xl overflow-hidden"
          >
            <div className="px-5 py-4 border-b border-slate-200/70 dark:border-emerald-300/[0.09] flex items-center gap-3">
              <div className="h-9 w-9 rounded-xl bg-sky-50 dark:bg-teal-500/15 border border-sky-200/70 dark:border-teal-400/25 flex items-center justify-center shrink-0">
                <Activity className="h-4 w-4 text-sky-600 dark:text-teal-300" />
              </div>
              <div>
                <h2 className="text-sm font-semibold text-slate-900 dark:text-emerald-50">
                  Recent OTP &amp; Verification Events
                </h2>
                <p className="text-xs text-slate-500 dark:text-emerald-100/65">
                  Live authentication audit history from PostgreSQL
                </p>
              </div>
            </div>

            <div className="divide-y divide-slate-100 dark:divide-emerald-300/[0.08]">
              {(data?.recent_security_events || []).length === 0 ? (
                <div className="px-5 py-10 text-center text-xs text-slate-400 dark:text-emerald-200/50">
                  No OTP events recorded yet.
                </div>
              ) : (
                data?.recent_security_events.map((ev) => {
                  const isVerified = ev.status === "VERIFIED";
                  const isPending = ev.status === "PENDING";
                  return (
                    <div
                      key={ev.otp_no}
                      className="px-5 py-3.5 flex items-center justify-between gap-4 text-xs hover:bg-slate-50/70 dark:hover:bg-emerald-300/[0.04] transition-colors"
                    >
                      <div className="flex items-center gap-3 min-w-0">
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
                          <div className="font-semibold text-slate-900 dark:text-emerald-50 truncate">
                            {ev.device_name}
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
          </motion.div>
        </div>

        {/* Right Column: Current Session + Active Security Posture */}
        <div className="lg:col-span-4 space-y-5">
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.3, delay: 0.18, ease: easeCurve }}
            className="surface-card rounded-2xl p-5 overflow-hidden"
          >
            <div className="pointer-events-none absolute inset-x-8 top-0 h-px bg-gradient-to-r from-transparent via-indigo-500/35 dark:via-emerald-400/40 to-transparent" />
            <div className="pb-4 border-b border-slate-200/70 dark:border-emerald-300/[0.09] flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="h-8 w-8 rounded-lg bg-indigo-50 dark:bg-emerald-500/15 border border-indigo-200/70 dark:border-emerald-400/25 flex items-center justify-center">
                  <Globe className="h-4 w-4 text-indigo-600 dark:text-emerald-300" />
                </div>
                <div>
                  <h2 className="text-sm font-semibold text-slate-900 dark:text-emerald-50">
                    Current Session
                  </h2>
                  <p className="text-[11px] text-slate-500 dark:text-emerald-100/65">
                    Active client environment
                  </p>
                </div>
              </div>
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 dark:bg-emerald-500/15 border border-emerald-200/70 dark:border-emerald-400/25 px-2 py-0.5 text-[10px] font-semibold text-emerald-700 dark:text-emerald-300">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 dark:bg-emerald-400" />
                Live
              </span>
            </div>

            <dl className="mt-3 divide-y divide-slate-100 dark:divide-emerald-300/[0.08] text-xs">
              {[
                { label: "Device", value: session?.device_name || "This device" },
                { label: "Browser", value: session?.browser || "—" },
                { label: "OS", value: session?.os || "—" },
                { label: "Role", value: (kpis?.role || "admin").toUpperCase() },
                { label: "Company", value: `#${data?.company_no ?? 1}` },
              ].map((row) => (
                <div key={row.label} className="py-2.5 flex items-center justify-between gap-3">
                  <dt className="text-slate-500 dark:text-emerald-200/65">{row.label}</dt>
                  <dd className="font-semibold text-slate-900 dark:text-emerald-50 truncate text-right">
                    {row.value}
                  </dd>
                </div>
              ))}
            </dl>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.3, delay: 0.24, ease: easeCurve }}
            className="surface-card rounded-2xl p-5 overflow-hidden bg-gradient-to-br from-white via-white to-emerald-50/40 dark:from-[#07241c] dark:via-[#07241c] dark:to-[#006A4E]/25"
          >
            <div className="pb-4 border-b border-slate-200/70 dark:border-emerald-300/[0.09] flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="h-8 w-8 rounded-lg bg-emerald-50 dark:bg-emerald-500/15 border border-emerald-200/70 dark:border-emerald-400/25 flex items-center justify-center">
                  <ShieldCheck className="h-4 w-4 text-emerald-600 dark:text-emerald-300" />
                </div>
                <h2 className="text-sm font-semibold text-slate-900 dark:text-emerald-50">
                  Active Protections
                </h2>
              </div>
              <span className="rounded-full bg-emerald-50 dark:bg-emerald-500/15 border border-emerald-200/70 dark:border-emerald-400/25 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-emerald-700 dark:text-emerald-300">
                Enforced
              </span>
            </div>

            <div className="mt-3.5 space-y-3 text-xs">
              {[
                { icon: Lock, label: "Brute-Force Rate Limiter" },
                { icon: KeyRound, label: "SHA-256 Email OTP 2FA" },
                { icon: Fingerprint, label: "Environment-Bound Device ID" },
                { icon: ShieldCheck, label: "JWT Rotation & JTI Revocation" },
              ].map((item) => (
                <div
                  key={item.label}
                  className="flex items-center justify-between gap-2 rounded-xl px-2.5 py-2 bg-slate-50/80 dark:bg-emerald-300/[0.05] border border-slate-200/60 dark:border-emerald-300/[0.09]"
                >
                  <span className="flex items-center gap-2.5 font-medium text-slate-700 dark:text-emerald-100/90">
                    <item.icon className="h-3.5 w-3.5 text-indigo-500 dark:text-emerald-300 shrink-0" />
                    {item.label}
                  </span>
                  <CheckCircle2 className="h-4 w-4 text-emerald-500 dark:text-emerald-400 shrink-0" />
                </div>
              ))}
            </div>
          </motion.div>
        </div>
      </div>
    </div>
  );
}
