"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import { ArrowUpRight, CheckCircle2, Download, Plug, ScanBarcode, Search, Sparkles } from "lucide-react";
import { COMMERCE_MODULES, COMMERCE_MODULE_MAP } from "@/config/commerce";
import { EASE_CURVE } from "@/config/motion";
import { apiRequest } from "@/lib/api";
import { exportCsvFile } from "@/lib/format";
import { useToast } from "@/providers/ToastProvider";
import type { CommerceModuleKey } from "@/types";

export default function CommerceModuleView({ moduleKey }: { moduleKey: CommerceModuleKey }) {
  const { toast } = useToast();
  const cfg = COMMERCE_MODULE_MAP[moduleKey];
  const Icon = cfg.icon;

  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [liveRows, setLiveRows] = useState<typeof cfg.rows>([]);

  useEffect(() => {
    if (moduleKey === "sales") {
      apiRequest<{
        receipts: Array<{
          pos_receipt_no: number;
          receipt_number: string;
          customer_name?: string;
          branch_name?: string;
          channel: string;
          grand_total: number;
          status: string;
          synced_from_offline?: boolean;
        }>;
      }>("/pos/receipts")
        .then((res) => {
          setLiveRows(
            (res.receipts || []).map((r) => ({
              id: `pos-${r.pos_receipt_no}`,
              primary: r.customer_name || "Walk-in POS",
              secondary: `${r.receipt_number} · ${r.branch_name || "POS Terminal"}`,
              channel: r.synced_from_offline ? `${r.channel} (Offline Sync)` : r.channel || "Retail POS",
              metric: `$${Number(r.grand_total || 0).toLocaleString(undefined, { minimumFractionDigits: 2 })}`,
              status: r.status === "PAID" || r.status === "COMPLETED" ? "Completed" : "Processing",
              tone: (r.status === "PAID" || r.status === "COMPLETED" ? "emerald" : "amber") as "emerald" | "amber",
              updated: "Live POS",
            }))
          );
        })
        .catch(() => {});
      return;
    }

    const cat = moduleKey === "payments" ? "PAYMENT" : "ECOMMERCE";
    apiRequest<
      Array<{
        sync_txn_no: number;
        external_ref: string;
        customer_or_party?: string;
        channel_label?: string;
        provider: string;
        amount: number;
        currency_code: string;
        status: string;
      }>
    >(`/integrations/transactions?category=${cat}`)
      .then((txns) => {
        setLiveRows(
          txns.map((t) => ({
            id: `live-${t.sync_txn_no}`,
            primary: t.external_ref,
            secondary: t.customer_or_party || t.provider,
            channel: t.channel_label || t.provider,
            metric: `${t.currency_code} ${Number(t.amount).toLocaleString()}`,
            status: t.status === "SETTLED" || t.status === "PAID" ? "Completed" : "In Progress",
            tone: (t.status === "SETTLED" || t.status === "PAID" ? "emerald" : "indigo") as "emerald" | "indigo",
            updated: "Live Sync",
          }))
        );
      })
      .catch(() => {});
  }, [moduleKey]);

  const combinedRows = useMemo(() => [...liveRows, ...cfg.rows], [liveRows, cfg.rows]);

  const filteredRows = useMemo(() => {
    const q = query.trim().toLowerCase();
    return combinedRows.filter((r) => {
      const matchesStatus = statusFilter === "ALL" || r.status === statusFilter;
      const matchesQuery =
        !q ||
        r.primary.toLowerCase().includes(q) ||
        r.secondary.toLowerCase().includes(q) ||
        r.channel.toLowerCase().includes(q) ||
        r.status.toLowerCase().includes(q);
      return matchesStatus && matchesQuery;
    });
  }, [combinedRows, query, statusFilter]);

  const handleExportCsv = () => {
    exportCsvFile(
      `novaerp-${moduleKey}-${new Date().toISOString().slice(0, 10)}.csv`,
      cfg.columns,
      filteredRows.map((r) => [r.primary, r.channel, r.metric, r.status, r.updated])
    );
    toast({
      title: `${cfg.label} report exported`,
      description: `${filteredRows.length} row(s) downloaded as CSV.`,
      variant: "success",
    });
  };

  return (
    <div className="space-y-6">
      {/* Module Hero */}
      <section className="surface-card rounded-2xl p-6 overflow-hidden">
        <div className="top-sheen" />
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex items-start gap-4">
            <span
              className={`h-12 w-12 rounded-2xl border flex items-center justify-center shrink-0 ${cfg.accentWrap}`}
            >
              <Icon className="h-6 w-6" />
            </span>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-950 dark:text-white">
                  {cfg.title}
                </h1>
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 dark:bg-emerald-500/15 border border-emerald-200/80 dark:border-emerald-400/25 px-2.5 py-0.5 text-[10.5px] font-semibold text-emerald-700 dark:text-emerald-300">
                  <Sparkles className="h-3 w-3" />
                  {cfg.badge}
                </span>
              </div>
              <p className="text-[13px] text-slate-500 dark:text-emerald-100/65 mt-1 max-w-2xl">
                {cfg.subtitle}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <div className="inline-flex items-center rounded-xl bg-slate-100/90 dark:bg-emerald-300/[0.06] border border-slate-200/80 dark:border-emerald-300/[0.10] p-1">
              {COMMERCE_MODULES.map((item) => {
                const active = item.id === moduleKey;
                return (
                  <Link
                    key={item.id}
                    href={item.href}
                    className={`rounded-lg px-2.5 py-1.5 text-[11px] font-semibold transition-all ${
                      active
                        ? "bg-white dark:bg-[#0e2d24] text-slate-900 dark:text-emerald-50 shadow-xs"
                        : "text-slate-500 dark:text-emerald-200/60 hover:text-slate-900 dark:hover:text-emerald-100"
                    }`}
                  >
                    {item.label}
                  </Link>
                );
              })}
            </div>

            {moduleKey === "sales" && (
              <Link
                href="/sales/forms/transaction/point-of-sales"
                className="inline-flex items-center gap-1.5 rounded-xl border border-indigo-200/90 dark:border-emerald-400/35 bg-indigo-50/90 dark:bg-emerald-500/15 hover:bg-indigo-100/90 dark:hover:bg-emerald-500/25 px-3.5 py-2 text-xs font-semibold text-indigo-700 dark:text-emerald-200 transition"
              >
                <ScanBarcode className="h-3.5 w-3.5" />
                Open Point Of Sales
              </Link>
            )}

            {(moduleKey === "payments" || moduleKey === "ecommerce") && (
              <Link
                href="/integrations"
                className="inline-flex items-center gap-1.5 rounded-xl border border-indigo-200/90 dark:border-emerald-400/35 bg-indigo-50/90 dark:bg-emerald-500/15 hover:bg-indigo-100/90 dark:hover:bg-emerald-500/25 px-3.5 py-2 text-xs font-semibold text-indigo-700 dark:text-emerald-200 transition"
              >
                <Plug className="h-3.5 w-3.5" />
                Connectors &amp; Webhooks
              </Link>
            )}

            <button
              type="button"
              onClick={handleExportCsv}
              className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-b from-indigo-600 to-indigo-700 hover:from-indigo-500 hover:to-indigo-600 dark:from-emerald-500 dark:to-[#006A4E] dark:hover:from-emerald-400 dark:hover:to-emerald-600 px-3.5 py-2 text-xs font-semibold text-white shadow-luminous dark:shadow-luminous-emerald transition"
            >
              <Download className="h-3.5 w-3.5" />
              Export CSV
            </button>
          </div>
        </div>
      </section>

      {/* 4 KPI Strip */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {cfg.kpis.map((kpi) => (
          <div key={kpi.label} className="surface-card-hover rounded-2xl p-5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-slate-500 dark:text-emerald-200/65">
                {kpi.label}
              </span>
              <span className="inline-flex items-center gap-0.5 rounded-full bg-emerald-50 dark:bg-emerald-500/15 border border-emerald-200/75 dark:border-emerald-400/25 px-2 py-0.5 text-[10px] font-semibold text-emerald-700 dark:text-emerald-300">
                <ArrowUpRight className="h-2.5 w-2.5" />
                {kpi.delta}
              </span>
            </div>
            <div className="mt-2.5 text-[26px] font-bold tracking-tight tabular-nums text-slate-950 dark:text-white leading-none">
              {kpi.value}
            </div>
            <div className="mt-2 text-[11.5px] text-slate-500 dark:text-emerald-200/55">
              {kpi.sub}
            </div>
          </div>
        ))}
      </section>

      {/* Operations Table + Telemetry Rail */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <section className="lg:col-span-8 surface-card rounded-2xl overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200/75 dark:border-emerald-300/[0.09] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-1.5 flex-wrap">
              {cfg.statuses.map((st) => {
                const active = statusFilter === st;
                return (
                  <button
                    key={st}
                    type="button"
                    onClick={() => setStatusFilter(st)}
                    className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold transition-all ${
                      active
                        ? "bg-indigo-600 dark:bg-emerald-500/25 text-white dark:text-emerald-100 border border-indigo-600 dark:border-emerald-400/40"
                        : "surface-subtle text-slate-500 dark:text-emerald-200/65 hover:text-slate-800 dark:hover:text-emerald-100"
                    }`}
                  >
                    {st === "ALL" ? "All" : st}
                  </button>
                );
              })}
            </div>

            <div className="relative sm:w-56">
              <Search className="h-3.5 w-3.5 text-slate-400 dark:text-emerald-200/55 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search records..."
                className="w-full rounded-xl border border-slate-200/85 dark:border-emerald-300/[0.12] bg-slate-50/80 dark:bg-emerald-300/[0.04] pl-8 pr-3 py-1.5 text-xs text-slate-900 dark:text-emerald-50 placeholder:text-slate-400 dark:placeholder:text-emerald-200/45 focus:bg-white dark:focus:bg-[#0c241e] focus:border-indigo-400 dark:focus:border-emerald-400/50 focus:outline-none transition"
              />
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50/85 dark:bg-emerald-300/[0.035] border-b border-slate-200/65 dark:border-emerald-300/[0.08] text-[10.5px] font-semibold uppercase tracking-wider text-slate-500 dark:text-emerald-200/60">
                <tr>
                  <th className="px-5 py-3">{cfg.columns[0]}</th>
                  <th className="px-5 py-3">{cfg.columns[1]}</th>
                  <th className="px-5 py-3">{cfg.columns[2]}</th>
                  <th className="px-5 py-3">{cfg.columns[3]}</th>
                  <th className="px-5 py-3 text-right">{cfg.columns[4]}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-emerald-300/[0.07]">
                {filteredRows.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="px-5 py-10 text-center text-slate-400 dark:text-emerald-200/55">
                      No matching records found.
                    </td>
                  </tr>
                ) : (
                  filteredRows.map((row) => {
                    const pillClass =
                      row.tone === "emerald"
                        ? "bg-emerald-50 dark:bg-emerald-500/15 border-emerald-200/80 dark:border-emerald-400/25 text-emerald-700 dark:text-emerald-300"
                        : row.tone === "amber"
                        ? "bg-amber-50 dark:bg-amber-500/15 border-amber-200/80 dark:border-amber-400/25 text-amber-700 dark:text-amber-300"
                        : row.tone === "rose"
                        ? "bg-rose-50 dark:bg-rose-500/15 border-rose-200/80 dark:border-rose-400/25 text-rose-700 dark:text-rose-300"
                        : "bg-indigo-50 dark:bg-teal-500/15 border-indigo-200/80 dark:border-teal-400/25 text-indigo-700 dark:text-teal-300";

                    return (
                      <tr
                        key={row.id}
                        className="hover:bg-slate-50/75 dark:hover:bg-emerald-300/[0.035] transition-colors"
                      >
                        <td className="px-5 py-3.5">
                          <div className="font-semibold text-slate-900 dark:text-emerald-50">
                            {row.primary}
                          </div>
                          <div className="text-[11px] font-mono text-slate-400 dark:text-emerald-200/55 mt-0.5">
                            {row.secondary}
                          </div>
                        </td>
                        <td className="px-5 py-3.5 text-slate-600 dark:text-emerald-100/80">
                          {row.channel}
                        </td>
                        <td className="px-5 py-3.5 font-semibold tabular-nums text-slate-900 dark:text-emerald-50">
                          {row.metric}
                        </td>
                        <td className="px-5 py-3.5">
                          <span
                            className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[10.5px] font-semibold ${pillClass}`}
                          >
                            {row.status}
                          </span>
                        </td>
                        <td className="px-5 py-3.5 text-right text-slate-400 dark:text-emerald-200/55 tabular-nums">
                          {row.updated}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </section>

        <div className="lg:col-span-4 space-y-5">
          <section className="surface-card rounded-2xl p-5">
            <div className="flex items-center justify-between gap-2 mb-4">
              <div>
                <h2 className="text-sm font-semibold text-slate-900 dark:text-emerald-50">
                  {cfg.chartTitle}
                </h2>
                <p className="text-[11px] text-slate-500 dark:text-emerald-200/60">
                  Commerce OS telemetry preview
                </p>
              </div>
              <span className="rounded-full bg-emerald-50 dark:bg-emerald-500/15 border border-emerald-200/75 dark:border-emerald-400/25 px-2 py-0.5 text-[10px] font-semibold text-emerald-700 dark:text-emerald-300">
                {cfg.chartDelta}
              </span>
            </div>

            <div className="rounded-2xl surface-subtle p-4 flex items-end justify-between gap-2.5 h-36">
              {cfg.chartBars.map((val, idx) => (
                <div
                  key={idx}
                  className="flex-1 h-full rounded-lg bg-slate-200/70 dark:bg-emerald-300/[0.07] flex items-end overflow-hidden"
                >
                  <motion.div
                    initial={false}
                    animate={{ height: `${val}%` }}
                    transition={{ duration: 0.45, delay: idx * 0.03, ease: EASE_CURVE }}
                    className={`w-full rounded-t-md bg-gradient-to-t ${cfg.barGradient}`}
                  />
                </div>
              ))}
            </div>
          </section>

          <section className="surface-card rounded-2xl p-5">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-emerald-50 mb-3">
              Engine Readiness
            </h2>
            <div className="space-y-2.5 text-xs">
              {cfg.healthItems.map((h) => (
                <div
                  key={h.label}
                  className="flex items-center justify-between gap-2 rounded-xl surface-subtle px-3 py-2.5"
                >
                  <span className="text-slate-600 dark:text-emerald-100/80 font-medium">
                    {h.label}
                  </span>
                  <span className="inline-flex items-center gap-1.5 font-semibold text-slate-900 dark:text-emerald-50">
                    <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500 dark:text-emerald-400" />
                    {h.value}
                  </span>
                </div>
              ))}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
