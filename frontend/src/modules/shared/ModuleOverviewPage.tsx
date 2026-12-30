"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowUpRight,
  FileBarChart2,
  FileSpreadsheet,
  FolderCog,
  Layers,
  Search,
  Sparkles,
  Wrench,
} from "lucide-react";
import { ERP_MODULE_MAP } from "@/modules/shared/registry";
import type { ErpModuleKey, ErpScreenCategory } from "@/modules/shared/types";
import { useAccess } from "@/providers/AccessProvider";

export default function ModuleOverviewPage({ moduleKey }: { moduleKey: ErpModuleKey }) {
  const mod = ERP_MODULE_MAP[moduleKey];
  const Icon = mod.icon;
  const { allowedModules, filterScreens } = useAccess();

  const [query, setQuery] = useState("");
  const [activeTab, setActiveTab] = useState<"all" | ErpScreenCategory>("all");

  const formsGroup = mod.groups.find((g) => g.key === "forms");
  const reportsGroup = mod.groups.find((g) => g.key === "reports");
  const hasDomainGroups = !formsGroup && !reportsGroup;
  const setupSub = formsGroup?.subGroups?.find((s) => s.key === "setup");
  const transactionSub = formsGroup?.subGroups?.find((s) => s.key === "transaction");

  const allDomainItems = useMemo(
    () => (hasDomainGroups ? filterScreens(mod.groups.flatMap((g) => g.items ?? [])) : []),
    [filterScreens, hasDomainGroups, mod.groups]
  );

  const permittedSetup = useMemo(
    () =>
      hasDomainGroups
        ? allDomainItems.filter((i) => i.category === "setup")
        : filterScreens(setupSub?.items ?? []),
    [allDomainItems, filterScreens, hasDomainGroups, setupSub?.items]
  );
  const permittedTransaction = useMemo(
    () =>
      hasDomainGroups
        ? allDomainItems.filter((i) => i.category === "transaction")
        : filterScreens(transactionSub?.items ?? []),
    [allDomainItems, filterScreens, hasDomainGroups, transactionSub?.items]
  );
  const permittedReports = useMemo(
    () =>
      hasDomainGroups
        ? allDomainItems.filter((i) => i.category === "reports")
        : filterScreens(reportsGroup?.items ?? []),
    [allDomainItems, filterScreens, hasDomainGroups, reportsGroup?.items]
  );

  const counts = {
    setup: permittedSetup.length,
    transaction: permittedTransaction.length,
    reports: permittedReports.length,
    total: permittedSetup.length + permittedTransaction.length + permittedReports.length,
  };

  const filterList = useMemo(() => {
    const q = query.trim().toLowerCase();
    return <T extends { label: string; code: string; description: string }>(items: T[]) => {
      if (!q) return items;
      return items.filter(
        (i) =>
          i.label.toLowerCase().includes(q) ||
          i.code.toLowerCase().includes(q) ||
          i.description.toLowerCase().includes(q)
      );
    };
  }, [query]);

  const setupItems = filterList(permittedSetup);
  const transactionItems = filterList(permittedTransaction);
  const reportItems = filterList(permittedReports);

  const showSetup = (activeTab === "all" || activeTab === "setup") && setupItems.length > 0;
  const showTransaction =
    (activeTab === "all" || activeTab === "transaction") && transactionItems.length > 0;
  const showReports = (activeTab === "all" || activeTab === "reports") && reportItems.length > 0;

  return (
    <div className="space-y-6">
      {/* Module Hero */}
      <section className="surface-card rounded-2xl p-6 overflow-hidden">
        <div className="top-sheen" />
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex items-start gap-4">
            <span
              className={`h-12 w-12 rounded-2xl border flex items-center justify-center shrink-0 ${mod.accentWrap}`}
            >
              <Icon className="h-6 w-6" />
            </span>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-950 dark:text-white">
                  {mod.label}
                </h1>
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 dark:bg-emerald-500/15 border border-emerald-200/80 dark:border-emerald-400/25 px-2.5 py-0.5 text-[10.5px] font-semibold text-emerald-700 dark:text-emerald-300">
                  <Sparkles className="h-3 w-3" />
                  {mod.code} · {counts.total} Screens
                </span>
              </div>
              <p className="text-[13px] text-slate-500 dark:text-emerald-100/65 mt-1 max-w-2xl">
                {mod.description}
              </p>
            </div>
          </div>

          {/* Switch between ERP Modules */}
          <div className="inline-flex items-center rounded-xl bg-slate-100/90 dark:bg-emerald-300/[0.06] border border-slate-200/80 dark:border-emerald-300/[0.10] p-1 shrink-0 self-start lg:self-center">
            {allowedModules.map((item) => {
              const active = item.key === moduleKey;
              return (
                <Link
                  key={item.key}
                  href={item.href}
                  prefetch={false}
                  className={`rounded-lg px-3 py-1.5 text-[11.5px] font-semibold transition-all ${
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
        </div>
      </section>

      {/* 3 Category Summary Cards */}
      <section className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        {[
          {
            key: "setup" as const,
            label: "Forms · Setup",
            value: counts.setup,
            sub: setupSub?.description || "Master configurations",
            icon: Wrench,
            tone: "bg-indigo-50 dark:bg-emerald-500/15 border-indigo-200/75 dark:border-emerald-400/25 text-indigo-600 dark:text-emerald-300",
          },
          {
            key: "transaction" as const,
            label: "Forms · Transaction",
            value: counts.transaction,
            sub: transactionSub?.description || "Operational workflows",
            icon: FileSpreadsheet,
            tone: "bg-sky-50 dark:bg-teal-500/15 border-sky-200/75 dark:border-teal-400/25 text-sky-600 dark:text-teal-300",
          },
          {
            key: "reports" as const,
            label: "Reports",
            value: counts.reports,
            sub: "Analytical registers, ledgers & pending queues",
            icon: FileBarChart2,
            tone: "bg-emerald-50 dark:bg-emerald-500/15 border-emerald-200/75 dark:border-emerald-400/25 text-emerald-600 dark:text-emerald-300",
          },
        ].map((card) => {
          const active = activeTab === card.key;
          return (
            <button
              key={card.key}
              type="button"
              onClick={() => setActiveTab((prev) => (prev === card.key ? "all" : card.key))}
              className={`text-left surface-card-hover rounded-2xl p-5 transition-all ${
                active ? "ring-2 ring-indigo-500/35 dark:ring-emerald-400/40" : ""
              }`}
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <span className="text-xs font-semibold text-slate-500 dark:text-emerald-200/65">
                    {card.label}
                  </span>
                  <div className="mt-2 text-[28px] font-bold tracking-tight tabular-nums text-slate-950 dark:text-white leading-none">
                    {card.value}
                  </div>
                </div>
                <span className={`h-9 w-9 rounded-xl border flex items-center justify-center shrink-0 ${card.tone}`}>
                  <card.icon className="h-4 w-4" />
                </span>
              </div>
              <p className="mt-2.5 text-[11.5px] text-slate-500 dark:text-emerald-200/55 line-clamp-2">
                {card.sub}
              </p>
            </button>
          );
        })}
      </section>

      {/* Filter Toolbar */}
      <section className="surface-card rounded-2xl px-4 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-1.5 flex-wrap">
          {(
            [
              { id: "all", label: `All (${counts.total})` },
              { id: "setup", label: `Forms: Setup (${counts.setup})` },
              { id: "transaction", label: `Forms: Transaction (${counts.transaction})` },
              { id: "reports", label: `Reports (${counts.reports})` },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`rounded-lg px-2.5 py-1.5 text-[11.5px] font-semibold transition-all ${
                activeTab === tab.id
                  ? "bg-indigo-600 dark:bg-emerald-500/25 text-white dark:text-emerald-100 border border-indigo-600 dark:border-emerald-400/40"
                  : "surface-subtle text-slate-500 dark:text-emerald-200/65 hover:text-slate-900 dark:hover:text-emerald-100"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="relative sm:w-72">
          <Search className="h-3.5 w-3.5 text-slate-400 dark:text-emerald-200/55 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={`Search ${mod.label} screens...`}
            className="w-full rounded-xl border border-slate-200/85 dark:border-emerald-300/[0.12] bg-slate-50/80 dark:bg-emerald-300/[0.04] pl-8 pr-3 py-1.5 text-xs text-slate-900 dark:text-emerald-50 placeholder:text-slate-400 dark:placeholder:text-emerald-200/45 focus:bg-white dark:focus:bg-[#0c241e] focus:border-indigo-400 dark:focus:border-emerald-400/50 focus:outline-none transition"
          />
        </div>
      </section>

      {/* Structured Tree Sections */}
      {!showSetup && !showTransaction && !showReports && (
        <section className="surface-card rounded-2xl p-10 text-center text-xs text-slate-500 dark:text-emerald-200/60">
          No screens match &ldquo;{query}&rdquo;.
        </section>
      )}

      {/* Domain-Grouped Sections (e.g. 9-Section User & Security Control) */}
      {hasDomainGroups &&
        mod.groups.map((grp) => {
          const items = filterList(
            filterScreens(grp.items ?? []).filter(
              (s) => activeTab === "all" || s.category === activeTab
            )
          );
          if (items.length === 0) return null;
          return (
            <section key={grp.key} className="surface-card rounded-2xl overflow-hidden">
              <div className="px-5 py-4 border-b border-slate-200/75 dark:border-emerald-300/[0.09] flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <span className="h-8 w-8 rounded-xl bg-indigo-50 dark:bg-emerald-500/15 border border-indigo-200/75 dark:border-emerald-400/25 flex items-center justify-center text-indigo-600 dark:text-emerald-300">
                    <Layers className="h-4 w-4" />
                  </span>
                  <div>
                    <h2 className="text-sm font-semibold text-slate-900 dark:text-emerald-50">
                      {grp.label}
                    </h2>
                    {grp.description && (
                      <p className="text-[11px] text-slate-500 dark:text-emerald-200/60">
                        {grp.description}
                      </p>
                    )}
                  </div>
                </div>
                <span className="rounded-full bg-slate-100 dark:bg-emerald-300/[0.08] px-2.5 py-0.5 text-[10.5px] font-semibold tabular-nums text-slate-600 dark:text-emerald-200">
                  {items.length}
                </span>
              </div>
              <div className="p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {items.map((item) => (
                  <Link
                    key={item.href}
                    href={item.href}
                    prefetch={false}
                    className="group rounded-xl surface-subtle border border-slate-200/70 dark:border-emerald-300/[0.09] hover:border-indigo-300/90 dark:hover:border-emerald-400/40 hover:bg-white dark:hover:bg-emerald-300/[0.06] p-3.5 transition-all flex flex-col justify-between gap-2"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <span className="font-mono text-[10px] font-semibold text-indigo-600 dark:text-emerald-300">
                          {item.code}
                        </span>
                        <div className="text-[13px] font-semibold text-slate-900 dark:text-emerald-50 mt-0.5 leading-snug">
                          {item.label}
                        </div>
                      </div>
                      <ArrowUpRight className="h-4 w-4 text-slate-300 dark:text-emerald-300/40 group-hover:text-indigo-600 dark:group-hover:text-emerald-300 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-all shrink-0" />
                    </div>
                    <p className="text-[11px] text-slate-500 dark:text-emerald-200/60 line-clamp-2">
                      {item.description}
                    </p>
                  </Link>
                ))}
              </div>
            </section>
          );
        })}

      {!hasDomainGroups && showSetup && (
        <section className="surface-card rounded-2xl overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200/75 dark:border-emerald-300/[0.09] flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <span className="h-8 w-8 rounded-xl bg-indigo-50 dark:bg-emerald-500/15 border border-indigo-200/75 dark:border-emerald-400/25 flex items-center justify-center text-indigo-600 dark:text-emerald-300">
                <FolderCog className="h-4 w-4" />
              </span>
              <div>
                <h2 className="text-sm font-semibold text-slate-900 dark:text-emerald-50">
                  Forms &rsaquo; Setup
                </h2>
                <p className="text-[11px] text-slate-500 dark:text-emerald-200/60">
                  {setupSub?.description}
                </p>
              </div>
            </div>
            <span className="rounded-full bg-slate-100 dark:bg-emerald-300/[0.08] px-2.5 py-0.5 text-[10.5px] font-semibold tabular-nums text-slate-600 dark:text-emerald-200">
              {setupItems.length}
            </span>
          </div>

          <div className="p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {setupItems.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                prefetch={false}
                className="group rounded-xl surface-subtle border border-slate-200/70 dark:border-emerald-300/[0.09] hover:border-indigo-300/90 dark:hover:border-emerald-400/40 hover:bg-white dark:hover:bg-emerald-300/[0.06] p-3.5 transition-all flex flex-col justify-between gap-2"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <span className="font-mono text-[10px] font-semibold text-indigo-600 dark:text-emerald-300">
                      {item.code}
                    </span>
                    <div className="text-[13px] font-semibold text-slate-900 dark:text-emerald-50 mt-0.5 leading-snug">
                      {item.label}
                    </div>
                  </div>
                  <ArrowUpRight className="h-4 w-4 text-slate-300 dark:text-emerald-300/40 group-hover:text-indigo-600 dark:group-hover:text-emerald-300 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-all shrink-0" />
                </div>
                <p className="text-[11px] text-slate-500 dark:text-emerald-200/60 line-clamp-2">
                  {item.description}
                </p>
              </Link>
            ))}
          </div>
        </section>
      )}

      {!hasDomainGroups && showTransaction && (
        <section className="surface-card rounded-2xl overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200/75 dark:border-emerald-300/[0.09] flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <span className="h-8 w-8 rounded-xl bg-sky-50 dark:bg-teal-500/15 border border-sky-200/75 dark:border-teal-400/25 flex items-center justify-center text-sky-600 dark:text-teal-300">
                <Layers className="h-4 w-4" />
              </span>
              <div>
                <h2 className="text-sm font-semibold text-slate-900 dark:text-emerald-50">
                  Forms &rsaquo; Transaction
                </h2>
                <p className="text-[11px] text-slate-500 dark:text-emerald-200/60">
                  {transactionSub?.description}
                </p>
              </div>
            </div>
            <span className="rounded-full bg-slate-100 dark:bg-emerald-300/[0.08] px-2.5 py-0.5 text-[10.5px] font-semibold tabular-nums text-slate-600 dark:text-emerald-200">
              {transactionItems.length}
            </span>
          </div>

          <div className="p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {transactionItems.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                prefetch={false}
                className="group rounded-xl surface-subtle border border-slate-200/70 dark:border-emerald-300/[0.09] hover:border-sky-300/90 dark:hover:border-teal-400/40 hover:bg-white dark:hover:bg-emerald-300/[0.06] p-3.5 transition-all flex flex-col justify-between gap-2"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <span className="font-mono text-[10px] font-semibold text-sky-600 dark:text-teal-300">
                      {item.code}
                    </span>
                    <div className="text-[13px] font-semibold text-slate-900 dark:text-emerald-50 mt-0.5 leading-snug">
                      {item.label}
                    </div>
                  </div>
                  <ArrowUpRight className="h-4 w-4 text-slate-300 dark:text-emerald-300/40 group-hover:text-sky-600 dark:group-hover:text-teal-300 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-all shrink-0" />
                </div>
                <p className="text-[11px] text-slate-500 dark:text-emerald-200/60 line-clamp-2">
                  {item.description}
                </p>
              </Link>
            ))}
          </div>
        </section>
      )}

      {!hasDomainGroups && showReports && (
        <section className="surface-card rounded-2xl overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200/75 dark:border-emerald-300/[0.09] flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <span className="h-8 w-8 rounded-xl bg-emerald-50 dark:bg-emerald-500/15 border border-emerald-200/75 dark:border-emerald-400/25 flex items-center justify-center text-emerald-600 dark:text-emerald-300">
                <FileBarChart2 className="h-4 w-4" />
              </span>
              <div>
                <h2 className="text-sm font-semibold text-slate-900 dark:text-emerald-50">
                  Reports
                </h2>
                <p className="text-[11px] text-slate-500 dark:text-emerald-200/60">
                  Operational registers, pending lists, valuation statements &amp; ledgers
                </p>
              </div>
            </div>
            <span className="rounded-full bg-slate-100 dark:bg-emerald-300/[0.08] px-2.5 py-0.5 text-[10.5px] font-semibold tabular-nums text-slate-600 dark:text-emerald-200">
              {reportItems.length}
            </span>
          </div>

          <div className="p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {reportItems.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                prefetch={false}
                className="group rounded-xl surface-subtle border border-slate-200/70 dark:border-emerald-300/[0.09] hover:border-emerald-300/90 dark:hover:border-emerald-400/40 hover:bg-white dark:hover:bg-emerald-300/[0.06] p-3.5 transition-all flex flex-col justify-between gap-2"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <span className="font-mono text-[10px] font-semibold text-emerald-600 dark:text-emerald-300">
                      {item.code}
                    </span>
                    <div className="text-[13px] font-semibold text-slate-900 dark:text-emerald-50 mt-0.5 leading-snug">
                      {item.label}
                    </div>
                  </div>
                  <ArrowUpRight className="h-4 w-4 text-slate-300 dark:text-emerald-300/40 group-hover:text-emerald-600 dark:group-hover:text-emerald-300 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-all shrink-0" />
                </div>
                <p className="text-[11px] text-slate-500 dark:text-emerald-200/60 line-clamp-2">
                  {item.description}
                </p>
              </Link>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
