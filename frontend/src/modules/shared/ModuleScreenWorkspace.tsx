"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  Calendar,
  ChevronRight,
  Download,
  FileBarChart2,
  FileSpreadsheet,
  FolderCog,
  Plus,
  Printer,
  Search,
} from "lucide-react";
import { exportCsvFile } from "@/lib/format";
import { useToast } from "@/providers/ToastProvider";
import {
  ERP_MODULE_MAP,
  findErpScreen,
  getModuleScreensByCategory,
} from "@/modules/shared/registry";
import type { ErpModuleKey, ErpScreenCategory } from "@/modules/shared/types";
import { getItemPermissionCode, useAccess } from "@/providers/AccessProvider";

interface ModuleScreenWorkspaceProps {
  moduleKey: ErpModuleKey;
  category: ErpScreenCategory;
  slug: string;
}

export default function ModuleScreenWorkspace({
  moduleKey,
  category,
  slug,
}: ModuleScreenWorkspaceProps) {
  const { toast } = useToast();
  const { can, filterScreens } = useAccess();
  const mod = ERP_MODULE_MAP[moduleKey];
  const screen = findErpScreen(moduleKey, category, slug);
  const siblings = filterScreens(getModuleScreensByCategory(moduleKey, category));

  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<"ALL" | "ACTIVE" | "PENDING" | "VERIFIED">("ALL");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");

  if (!screen) {
    return (
      <div className="surface-card rounded-2xl p-8 text-center space-y-3">
        <h1 className="text-lg font-bold text-slate-900 dark:text-emerald-50">Screen not found</h1>
        <p className="text-xs text-slate-500 dark:text-emerald-200/60">
          The requested {mod.label} screen could not be located.
        </p>
        <Link
          href={mod.href}
          className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 dark:bg-emerald-600 px-4 py-2 text-xs font-semibold text-white"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to {mod.label}
        </Link>
      </div>
    );
  }

  const isReport = category === "reports";
  const screenPerm = getItemPermissionCode(screen);
  const canExport = can(screenPerm, "EXPORT");
  const canPrimaryAction = isReport ? can(screenPerm, "PRINT") || can(screenPerm, "VIEW") : can(screenPerm, "ADD");
  const CategoryIcon =
    category === "setup"
      ? FolderCog
      : category === "transaction"
      ? FileSpreadsheet
      : FileBarChart2;

  const handleExportTemplate = () => {
    exportCsvFile(
      `novaerp-${moduleKey}-${category}-${slug}.csv`,
      screen.columns,
      []
    );
    toast({
      title: `${screen.label} CSV exported`,
      description: "Exported standard column header template.",
      variant: "success",
    });
  };

  const handlePrimaryAction = () => {
    toast({
      title: `${screen.actionLabel || "Action"} · ${screen.code}`,
      description: `${screen.label} workspace is ready to connect to /api/v1/${moduleKey}/${category}/${slug}.`,
      variant: "info",
    });
  };

  return (
    <div className="flex-1 flex flex-col gap-3 w-full">
      {/* Breadcrumb + Screen Hero */}
      <section className="surface-card rounded-2xl p-4 sm:p-5 overflow-hidden">
        <div className="top-sheen" />
        <div className="flex flex-wrap items-center gap-1.5 text-[11.5px] font-medium text-slate-500 dark:text-emerald-200/60 mb-3">
          <Link
            href={mod.href}
            className="hover:text-indigo-600 dark:hover:text-emerald-300 transition-colors"
          >
            {mod.label}
          </Link>
          <ChevronRight className="h-3 w-3 opacity-50" />
          <span>{screen.group}</span>
          {screen.subGroup && (
            <>
              <ChevronRight className="h-3 w-3 opacity-50" />
              <span>{screen.subGroup}</span>
            </>
          )}
          <ChevronRight className="h-3 w-3 opacity-50" />
          <span className="font-semibold text-slate-800 dark:text-emerald-50">{screen.label}</span>
        </div>

        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex items-start gap-3.5">
            <span
              className={`h-11 w-11 rounded-2xl border flex items-center justify-center shrink-0 ${mod.accentWrap}`}
            >
              <CategoryIcon className="h-5 w-5" />
            </span>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-950 dark:text-white">
                  {screen.label}
                </h1>
                <span className="rounded-full bg-slate-100 dark:bg-emerald-300/[0.09] border border-slate-200/80 dark:border-emerald-300/[0.14] px-2.5 py-0.5 font-mono text-[10.5px] font-semibold text-slate-700 dark:text-emerald-200">
                  {screen.code}
                </span>
              </div>
              <p className="text-[13px] text-slate-500 dark:text-emerald-100/65 mt-1 max-w-2xl">
                {screen.description}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <Link
              href={mod.href}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200/90 dark:border-emerald-300/[0.15] bg-white/95 dark:bg-emerald-300/[0.06] hover:border-indigo-300 dark:hover:border-emerald-400/35 px-3 py-2 text-xs font-semibold text-slate-700 dark:text-emerald-100 transition"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Module Hub
            </Link>

            {canExport && (
              <button
                type="button"
                onClick={handleExportTemplate}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200/90 dark:border-emerald-300/[0.15] bg-white/95 dark:bg-emerald-300/[0.06] hover:border-indigo-300 dark:hover:border-emerald-400/35 px-3 py-2 text-xs font-semibold text-slate-700 dark:text-emerald-100 transition"
              >
                <Download className="h-3.5 w-3.5" />
                Export CSV
              </button>
            )}

            {canPrimaryAction && (
              <button
                type="button"
                onClick={handlePrimaryAction}
                className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-b from-indigo-600 to-indigo-700 hover:from-indigo-500 hover:to-indigo-600 dark:from-emerald-500 dark:to-[#006A4E] dark:hover:from-emerald-400 dark:hover:to-emerald-600 px-3.5 py-2 text-xs font-semibold text-white shadow-luminous dark:shadow-luminous-emerald transition"
              >
                {isReport ? <Printer className="h-3.5 w-3.5" /> : <Plus className="h-3.5 w-3.5" />}
                {screen.actionLabel || (isReport ? "Run Report" : "New Entry")}
              </button>
            )}
          </div>
        </div>
      </section>

      {/* Main Grid: Data / Form Workspace + Sibling Tree Rail */}
      <div className="flex-1 grid grid-cols-1 lg:grid-cols-12 gap-3">
        <section className="lg:col-span-9 surface-card rounded-2xl overflow-hidden flex flex-col">
          {/* Toolbar */}
          <div className="px-5 py-4 border-b border-slate-200/75 dark:border-emerald-300/[0.09] flex flex-col md:flex-row md:items-center justify-between gap-3">
            {isReport ? (
              <div className="flex flex-wrap items-center gap-2">
                <div className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200/85 dark:border-emerald-300/[0.12] bg-slate-50/80 dark:bg-emerald-300/[0.04] px-2.5 py-1.5 text-xs">
                  <Calendar className="h-3.5 w-3.5 text-slate-400 dark:text-emerald-200/55" />
                  <input
                    type="date"
                    value={dateFrom}
                    onChange={(e) => setDateFrom(e.target.value)}
                    aria-label="From date"
                    className="bg-transparent text-xs text-slate-800 dark:text-emerald-50 focus:outline-none"
                  />
                  <span className="text-slate-400">to</span>
                  <input
                    type="date"
                    value={dateTo}
                    onChange={(e) => setDateTo(e.target.value)}
                    aria-label="To date"
                    className="bg-transparent text-xs text-slate-800 dark:text-emerald-50 focus:outline-none"
                  />
                </div>
              </div>
            ) : (
              <div className="flex items-center gap-1.5 flex-wrap">
                {(["ALL", "ACTIVE", "PENDING", "VERIFIED"] as const).map((st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => setStatusFilter(st)}
                    className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold transition-all ${
                      statusFilter === st
                        ? "bg-indigo-600 dark:bg-emerald-500/25 text-white dark:text-emerald-100 border border-indigo-600 dark:border-emerald-400/40"
                        : "surface-subtle text-slate-500 dark:text-emerald-200/65 hover:text-slate-800 dark:hover:text-emerald-100"
                    }`}
                  >
                    {st === "ALL" ? "All" : st.charAt(0) + st.slice(1).toLowerCase()}
                  </button>
                ))}
              </div>
            )}

            <div className="relative md:w-64">
              <Search className="h-3.5 w-3.5 text-slate-400 dark:text-emerald-200/55 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={`Filter ${screen.label}...`}
                className="w-full rounded-xl border border-slate-200/85 dark:border-emerald-300/[0.12] bg-slate-50/80 dark:bg-emerald-300/[0.04] pl-8 pr-3 py-1.5 text-xs text-slate-900 dark:text-emerald-50 placeholder:text-slate-400 dark:placeholder:text-emerald-200/45 focus:bg-white dark:focus:bg-[#0c241e] focus:border-indigo-400 dark:focus:border-emerald-400/50 focus:outline-none transition"
              />
            </div>
          </div>

          {/* Standard ERP Data Table */}
          <div className="overflow-x-auto flex-1">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50/85 dark:bg-emerald-300/[0.035] border-b border-slate-200/65 dark:border-emerald-300/[0.08] text-[10.5px] font-semibold uppercase tracking-wider text-slate-500 dark:text-emerald-200/60">
                <tr>
                  {screen.columns.map((col, idx) => (
                    <th
                      key={col}
                      className={`px-5 py-3 ${idx === screen.columns.length - 1 ? "text-right" : ""}`}
                    >
                      {col}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td colSpan={screen.columns.length} className="px-6 py-14 text-center">
                    <div className="max-w-md mx-auto space-y-2.5">
                      <div className="mx-auto h-10 w-10 rounded-xl surface-subtle flex items-center justify-center text-indigo-600 dark:text-emerald-300">
                        <CategoryIcon className="h-5 w-5" />
                      </div>
                      <div className="text-sm font-semibold text-slate-900 dark:text-emerald-50">
                        No {screen.label} records yet
                      </div>
                      <p className="text-xs text-slate-500 dark:text-emerald-200/60 leading-relaxed">
                        This screen is mounted at{" "}
                        <code className="font-mono text-[11px] text-indigo-600 dark:text-emerald-300">
                          {screen.href}
                        </code>{" "}
                        and registered in{" "}
                        <code className="font-mono text-[11px] text-slate-700 dark:text-emerald-100">
                          modules/{moduleKey}/menu.ts
                        </code>
                        .
                      </p>
                    </div>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </section>

        {/* Sibling Navigation Rail */}
        <aside className="lg:col-span-3 surface-card rounded-2xl overflow-hidden self-start">
          <div className="px-4 py-3.5 border-b border-slate-200/75 dark:border-emerald-300/[0.09] flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-900 dark:text-emerald-50">
              {screen.subGroup ? `${screen.group} · ${screen.subGroup}` : screen.group}
            </span>
            <span className="rounded-full bg-slate-100 dark:bg-emerald-300/[0.09] px-2 py-0.5 text-[10px] font-semibold tabular-nums text-slate-600 dark:text-emerald-200">
              {siblings.length}
            </span>
          </div>
          <nav className="p-2 space-y-0.5 max-h-[540px] overflow-y-auto">
            {siblings.map((item) => {
              const active = item.slug === slug;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  prefetch={false}
                  className={`flex items-center justify-between gap-2 rounded-xl px-3 py-2 text-xs font-medium transition-colors ${
                    active
                      ? "bg-gradient-to-r from-brand-100/90 via-brand-50 to-sky-50/80 dark:from-[#006A4E]/50 dark:via-emerald-500/20 dark:to-teal-500/15 text-brand-700 dark:text-emerald-50 font-semibold border border-brand-200/95 dark:border-emerald-400/35"
                      : "text-slate-600 dark:text-emerald-100/70 hover:bg-slate-100/80 dark:hover:bg-emerald-300/[0.06] hover:text-slate-900 dark:hover:text-emerald-50"
                  }`}
                >
                  <span className="truncate">{item.label}</span>
                  <span className="font-mono text-[9.5px] opacity-60 shrink-0">{item.code.split("-").pop()}</span>
                </Link>
              );
            })}
          </nav>
        </aside>
      </div>
    </div>
  );
}
