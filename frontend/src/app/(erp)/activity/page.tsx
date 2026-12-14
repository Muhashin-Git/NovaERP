"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  Activity,
  CheckCircle2,
  Clock,
  Download,
  Globe,
  KeyRound,
  RefreshCw,
  Search,
  ShieldCheck,
} from "lucide-react";
import { apiRequest } from "@/lib/api";
import { exportCsvFile } from "@/lib/format";
import { useToast } from "@/providers/ToastProvider";
import type { DashboardSummary, SecurityEvent } from "@/types";

export default function ActivityPage() {
  const { toast } = useToast();

  const [events, setEvents] = useState<SecurityEvent[]>([]);
  const [verifiedTotal, setVerifiedTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<"ALL" | "VERIFIED" | "PENDING" | "USED">("ALL");

  const loadActivity = useCallback(
    (isManual = false) => {
      if (isManual) setRefreshing(true);
      apiRequest<DashboardSummary>("/dashboard/summary")
        .then((res) => {
          setEvents(res.recent_security_events || []);
          setVerifiedTotal(res.kpis?.verified_otps ?? 0);
          if (isManual) toast({ title: "Audit stream updated", variant: "info" });
        })
        .catch(console.error)
        .finally(() => {
          setLoading(false);
          setRefreshing(false);
        });
    },
    [toast]
  );

  useEffect(() => {
    loadActivity(false);
  }, [loadActivity]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return events.filter((ev) => {
      const matchesStatus = statusFilter === "ALL" || ev.status === statusFilter;
      const matchesQuery =
        !q ||
        ev.device_name.toLowerCase().includes(q) ||
        ev.ip_address.toLowerCase().includes(q) ||
        ev.purpose.toLowerCase().includes(q) ||
        ev.status.toLowerCase().includes(q);
      return matchesStatus && matchesQuery;
    });
  }, [events, query, statusFilter]);

  const handleExportCsv = () => {
    exportCsvFile(
      `novaerp-audit-log-${new Date().toISOString().slice(0, 10)}.csv`,
      ["Event ID", "Purpose", "Device", "IP Address", "Status", "Timestamp"],
      filtered.map((e) => [
        e.otp_no,
        e.purpose,
        e.device_name,
        e.ip_address,
        e.status,
        e.created_at || "",
      ])
    );
    toast({
      title: "Audit CSV exported",
      description: `${filtered.length} record(s) saved locally.`,
      variant: "success",
    });
  };

  const pendingCount = events.filter((e) => e.status === "PENDING").length;
  const verifiedRecent = events.filter((e) => e.status === "VERIFIED").length;

  return (
    <div className="space-y-6">
      <section className="surface-card rounded-2xl p-6 overflow-hidden">
        <div className="pointer-events-none absolute -top-16 -right-12 h-48 w-48 rounded-full bg-sky-500/10 dark:bg-teal-500/20 blur-3xl" />
        <div className="top-sheen" />

        <div className="relative flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex items-start gap-4">
            <div className="h-12 w-12 rounded-2xl bg-gradient-to-br from-indigo-600 to-sky-500 dark:from-[#006A4E] dark:to-teal-500 flex items-center justify-center shadow-luminous dark:shadow-luminous-emerald shrink-0 ring-1 ring-white/25">
              <Activity className="h-6 w-6 text-white" />
            </div>
            <div>
              <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900 dark:text-emerald-50">
                Audit &amp; Authentication Activity
              </h1>
              <p className="text-[13px] text-slate-500 dark:text-emerald-100/65 mt-1 max-w-2xl">
                Immutable authentication history recording SHA-256 Email OTP challenges, verification outcomes, and originating IP telemetry.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => loadActivity(true)}
              disabled={refreshing}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200/90 dark:border-emerald-300/[0.14] bg-white/95 dark:bg-emerald-300/[0.06] hover:border-indigo-300 dark:hover:border-emerald-400/35 px-3.5 py-2 text-xs font-semibold text-slate-700 dark:text-emerald-100 shadow-xs transition"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? "animate-spin" : ""}`} />
              Refresh
            </button>

            <button
              type="button"
              onClick={handleExportCsv}
              disabled={filtered.length === 0}
              className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-indigo-600 to-blue-600 hover:from-indigo-500 hover:to-blue-500 dark:from-[#006A4E] dark:to-emerald-600 dark:hover:from-emerald-600 dark:hover:to-teal-500 disabled:opacity-50 px-4 py-2 text-xs font-semibold text-white shadow-luminous dark:shadow-luminous-emerald transition"
            >
              <Download className="h-3.5 w-3.5" />
              Export CSV
            </button>
          </div>
        </div>
      </section>

      <section className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        {[
          {
            label: "Total Verified OTPs",
            value: String(verifiedTotal),
            sub: "Lifetime confirmed challenges",
            icon: CheckCircle2,
            accent:
              "text-emerald-600 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-500/15 border-emerald-200/75 dark:border-emerald-400/25",
          },
          {
            label: "Recent Verified",
            value: String(verifiedRecent),
            sub: "In current audit window",
            icon: ShieldCheck,
            accent:
              "text-indigo-600 dark:text-teal-300 bg-indigo-50 dark:bg-teal-500/15 border-indigo-200/75 dark:border-teal-400/25",
          },
          {
            label: "Pending Challenges",
            value: String(pendingCount),
            sub: "Awaiting 6-digit code entry",
            icon: KeyRound,
            accent:
              "text-amber-600 dark:text-amber-300 bg-amber-50 dark:bg-amber-500/15 border-amber-200/75 dark:border-amber-400/25",
          },
        ].map((card) => (
          <div key={card.label} className="surface-card rounded-2xl p-5 flex items-center gap-3.5">
            <span className={`h-10 w-10 rounded-xl border flex items-center justify-center shrink-0 ${card.accent}`}>
              <card.icon className="h-4 w-4" />
            </span>
            <div>
              <div className="text-[11.5px] font-medium text-slate-500 dark:text-emerald-100/65">
                {card.label}
              </div>
              <div className="text-xl font-bold tabular-nums text-slate-900 dark:text-emerald-50 leading-tight mt-0.5">
                {card.value}
              </div>
              <div className="text-[11px] text-slate-400 dark:text-emerald-200/55">{card.sub}</div>
            </div>
          </div>
        ))}
      </section>

      <section className="surface-card rounded-2xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200/75 dark:border-emerald-300/[0.09] flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="flex items-center gap-1.5 flex-wrap">
            {(["ALL", "VERIFIED", "PENDING", "USED"] as const).map((status) => {
              const active = statusFilter === status;
              return (
                <button
                  key={status}
                  type="button"
                  onClick={() => setStatusFilter(status)}
                  className={`rounded-lg px-3 py-1.5 text-[11px] font-semibold transition-all ${
                    active
                      ? "bg-indigo-600 dark:bg-emerald-500/25 text-white dark:text-emerald-100 border border-indigo-600 dark:border-emerald-400/40 shadow-xs"
                      : "surface-subtle text-slate-500 dark:text-emerald-200/65 hover:text-slate-800 dark:hover:text-emerald-100"
                  }`}
                >
                  {status === "ALL" ? "All Events" : status}
                </button>
              );
            })}
          </div>

          <div className="relative md:w-64">
            <Search className="h-3.5 w-3.5 text-slate-400 dark:text-emerald-200/55 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search device, IP, purpose..."
              className="w-full rounded-xl border border-slate-200/85 dark:border-emerald-300/[0.12] bg-slate-50/80 dark:bg-emerald-300/[0.04] pl-8 pr-3 py-1.5 text-xs text-slate-900 dark:text-emerald-50 placeholder:text-slate-400 dark:placeholder:text-emerald-200/45 focus:bg-white dark:focus:bg-[#0c241e] focus:border-indigo-400 dark:focus:border-emerald-400/50 focus:outline-none transition"
            />
          </div>
        </div>

        {loading ? (
          <div className="p-5 space-y-3">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="h-14 rounded-xl skeleton-shimmer" />
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <div className="p-12 text-center text-xs text-slate-400 dark:text-emerald-200/55">
            No audit events match your current filters.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50/85 dark:bg-emerald-300/[0.035] border-b border-slate-200/65 dark:border-emerald-300/[0.08] text-[10.5px] font-semibold uppercase tracking-wider text-slate-500 dark:text-emerald-200/60">
                <tr>
                  <th className="px-5 py-3">ID</th>
                  <th className="px-5 py-3">Device &amp; Purpose</th>
                  <th className="px-5 py-3">IP Address</th>
                  <th className="px-5 py-3">Timestamp</th>
                  <th className="px-5 py-3 text-right">Outcome</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-emerald-300/[0.07]">
                {filtered.map((ev) => {
                  const isVerified = ev.status === "VERIFIED";
                  const isPending = ev.status === "PENDING";
                  return (
                    <tr
                      key={ev.otp_no}
                      className="hover:bg-slate-50/75 dark:hover:bg-emerald-300/[0.035] transition-colors"
                    >
                      <td className="px-5 py-3.5 font-mono text-[11px] text-slate-500 dark:text-emerald-200/65">
                        #{ev.otp_no}
                      </td>
                      <td className="px-5 py-3.5">
                        <div className="font-semibold text-slate-900 dark:text-emerald-50">
                          {ev.device_name}
                        </div>
                        <div className="text-[11px] text-slate-400 dark:text-emerald-200/55 font-mono">
                          {ev.purpose}
                        </div>
                      </td>
                      <td className="px-5 py-3.5">
                        <span className="inline-flex items-center gap-1 rounded-md surface-subtle px-2 py-0.5 font-mono text-[11px] text-slate-700 dark:text-emerald-100/90">
                          <Globe className="h-3 w-3 text-slate-400 dark:text-emerald-300/70" />
                          {ev.ip_address}
                        </span>
                      </td>
                      <td className="px-5 py-3.5 text-slate-500 dark:text-emerald-100/65 tabular-nums">
                        <span className="inline-flex items-center gap-1.5">
                          <Clock className="h-3 w-3 text-slate-400 dark:text-emerald-300/65" />
                          {ev.created_at ? new Date(ev.created_at).toLocaleString() : "—"}
                        </span>
                      </td>
                      <td className="px-5 py-3.5 text-right">
                        <span
                          className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[10.5px] font-semibold tracking-wide ${
                            isVerified
                              ? "bg-emerald-50 dark:bg-emerald-500/15 border-emerald-200/80 dark:border-emerald-400/25 text-emerald-700 dark:text-emerald-300"
                              : isPending
                              ? "bg-amber-50 dark:bg-amber-500/15 border-amber-200/80 dark:border-amber-400/25 text-amber-700 dark:text-amber-300"
                              : "bg-slate-100 dark:bg-emerald-300/[0.08] border-slate-200/80 dark:border-emerald-300/[0.12] text-slate-600 dark:text-emerald-100/80"
                          }`}
                        >
                          {ev.status}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
