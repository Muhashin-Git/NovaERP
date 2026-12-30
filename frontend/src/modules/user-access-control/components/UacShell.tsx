"use client";

import React from "react";
import Link from "next/link";
import {
  ArrowLeft,
  ChevronRight,
  FileBarChart2,
  FileSpreadsheet,
  FolderCog,
  RefreshCw,
} from "lucide-react";
import { ERP_MODULE_MAP, findErpScreen } from "@/modules/shared/registry";
import type { ErpScreenCategory } from "@/modules/shared/types";
import { useAccess } from "@/providers/AccessProvider";
import type { KpiCard } from "../types";

export function ToneBadge({ value }: { value: string }) {
  const v = value.toUpperCase();
  let cls =
    "bg-indigo-50 dark:bg-teal-500/15 border-indigo-200/75 dark:border-teal-400/25 text-indigo-700 dark:text-teal-200";
  if (
    /ACTIVE|ALLOW|CLEAR|TRUSTED|PASS|APPROVED|SUCCESS|COMPLETED|ENFORCED|KEEP|VERIFIED|REMEDIATED|VISIBLE|TOTP_ACTIVE|INTACT/.test(
      v
    )
  ) {
    cls =
      "bg-emerald-50 dark:bg-emerald-500/15 border-emerald-200/80 dark:border-emerald-400/30 text-emerald-700 dark:text-emerald-300";
  } else if (
    /DENY|BLOCK|REVOKED|SUSPENDED|LOCKED|CONFLICT|CRITICAL|FAILED|REJECTED|OPEN|HIGH|REVOKE|TAMPERED|INACTIVE|NO_MFA|BROKEN/.test(
      v
    )
  ) {
    cls =
      "bg-rose-50 dark:bg-rose-500/15 border-rose-200/80 dark:border-rose-400/30 text-rose-700 dark:text-rose-300";
  } else if (/PENDING|WARN|STEP-UP|ACCEPTED|MEDIUM|ACTION_NEEDED|EXPIRED|HIDDEN|ACKNOWLEDGED|DISABLED/.test(v)) {
    cls =
      "bg-amber-50 dark:bg-amber-500/15 border-amber-200/80 dark:border-amber-400/30 text-amber-700 dark:text-amber-300";
  }
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[10.5px] font-semibold tracking-wide whitespace-nowrap ${cls}`}
    >
      {value.replace(/_/g, " ")}
    </span>
  );
}

const KPI_ACCENT: Record<string, string> = {
  emerald: "from-emerald-500 to-teal-500 dark:from-emerald-400 dark:to-teal-300",
  rose: "from-rose-500 to-orange-500 dark:from-rose-400 dark:to-amber-400",
  amber: "from-amber-500 to-orange-500 dark:from-amber-400 dark:to-yellow-300",
  sky: "from-sky-500 to-indigo-500 dark:from-teal-400 dark:to-emerald-400",
  indigo: "from-violet-500 to-indigo-500 dark:from-[#006A4E] dark:to-emerald-400",
};

export interface UacTabItem {
  id: string;
  label: string;
  badge?: number | string;
}

interface UacShellProps {
  category: ErpScreenCategory;
  slug: string;
  kpis?: KpiCard[];
  tabs?: UacTabItem[];
  activeTab?: string;
  onTabChange?: (tabId: string) => void;
  actions?: React.ReactNode;
  onRefresh?: () => void;
  refreshing?: boolean;
  fullWidth?: boolean;
  children: React.ReactNode;
}

export function UacShell({
  category,
  slug,
  kpis = [],
  tabs,
  activeTab,
  onTabChange,
  actions,
  onRefresh,
  refreshing = false,
  children,
}: UacShellProps) {
  const { access } = useAccess();
  const mod = ERP_MODULE_MAP["user-access-control"];
  const screen = findErpScreen("user-access-control", category, slug);
  const dynamicLabel = (screen && access?.menus?.[screen.href]?.display_label) || screen?.label || slug;

  const CategoryIcon =
    category === "setup"
      ? FolderCog
      : category === "transaction"
      ? FileSpreadsheet
      : FileBarChart2;

  return (
    <div className="flex-1 flex flex-col gap-3.5 w-full">
      {/* Screen Header */}
      <section className="surface-card rounded-2xl p-4 sm:p-5 overflow-hidden">
        <div className="top-sheen" />
        <div className="flex flex-wrap items-center gap-1.5 text-[11.5px] font-medium text-slate-500 dark:text-emerald-200/60 mb-2.5">
          <Link href={mod.href} className="hover:text-indigo-600 dark:hover:text-emerald-300 transition-colors">
            {mod.label}
          </Link>
          <ChevronRight className="h-3 w-3 opacity-50" />
          <span>{screen?.group ?? "Security"}</span>
          <ChevronRight className="h-3 w-3 opacity-50" />
          <span className="font-semibold text-slate-800 dark:text-emerald-50">{dynamicLabel}</span>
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
                  {dynamicLabel}
                </h1>
                {screen?.code && (
                  <span className="rounded-full bg-slate-100 dark:bg-emerald-300/[0.09] border border-slate-200/80 dark:border-emerald-300/[0.14] px-2.5 py-0.5 font-mono text-[10.5px] font-semibold text-slate-700 dark:text-emerald-200">
                    {screen.code}
                  </span>
                )}
              </div>
              {screen?.description && (
                <p className="text-[13px] text-slate-500 dark:text-emerald-100/65 mt-1 max-w-3xl">
                  {screen.description}
                </p>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <Link
              href={mod.href}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200/90 dark:border-emerald-300/[0.15] bg-white/95 dark:bg-emerald-300/[0.06] hover:border-indigo-300 dark:hover:border-emerald-400/35 px-3 py-2 text-xs font-semibold text-slate-700 dark:text-emerald-100 transition"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Command Center
            </Link>

            {onRefresh && (
              <button
                type="button"
                onClick={onRefresh}
                disabled={refreshing}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200/90 dark:border-emerald-300/[0.15] bg-white/95 dark:bg-emerald-300/[0.06] hover:border-indigo-300 dark:hover:border-emerald-400/35 px-3 py-2 text-xs font-semibold text-slate-700 dark:text-emerald-100 transition"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? "animate-spin" : ""}`} />
                Refresh
              </button>
            )}

            {actions}
          </div>
        </div>

        {/* Optional Unified Segmented Tab Bar */}
        {tabs && tabs.length > 0 && onTabChange && (
          <div className="mt-4 pt-3.5 border-t border-slate-200/75 dark:border-emerald-300/[0.09] flex items-center gap-1.5 flex-wrap">
            {tabs.map((tab) => {
              const active = tab.id === activeTab;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => onTabChange(tab.id)}
                  className={`inline-flex items-center gap-2 rounded-xl px-3.5 py-2 text-xs font-semibold transition-all ${
                    active
                      ? "bg-indigo-600 dark:bg-emerald-500/25 text-white dark:text-emerald-100 border border-indigo-600 dark:border-emerald-400/40 shadow-xs"
                      : "text-slate-600 dark:text-emerald-200/70 hover:bg-slate-100/90 dark:hover:bg-emerald-300/[0.07] hover:text-slate-900 dark:hover:text-emerald-50 border border-transparent"
                  }`}
                >
                  <span>{tab.label}</span>
                  {tab.badge !== undefined && tab.badge !== null && tab.badge !== "" && (
                    <span
                      className={`rounded-full px-1.5 py-0.5 font-mono text-[10px] leading-none ${
                        active
                          ? "bg-white/20 text-white dark:bg-emerald-400/25 dark:text-emerald-100"
                          : "bg-slate-200/80 dark:bg-emerald-300/[0.12] text-slate-600 dark:text-emerald-200"
                      }`}
                    >
                      {tab.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        )}
      </section>

      {/* KPI Strip */}
      {kpis.length > 0 && (
        <section
          className={`grid grid-cols-1 gap-3 ${
            kpis.length >= 4
              ? "sm:grid-cols-2 lg:grid-cols-4"
              : kpis.length === 2
              ? "sm:grid-cols-2"
              : "sm:grid-cols-3"
          }`}
        >
          {kpis.map((card) => (
            <div key={card.label} className="surface-card-hover rounded-2xl p-4 overflow-hidden">
              <div
                className={`pointer-events-none absolute inset-x-0 top-0 h-[2px] bg-gradient-to-r ${
                  KPI_ACCENT[card.tone] ?? KPI_ACCENT.indigo
                } opacity-80`}
              />
              <div className="text-[11px] font-semibold text-slate-500 dark:text-emerald-200/65">
                {card.label}
              </div>
              <div className="text-xl font-bold tabular-nums text-slate-950 dark:text-white mt-1 truncate">
                {card.value}
              </div>
              {card.sub && (
                <div className="text-[11px] text-slate-400 dark:text-emerald-200/55 mt-0.5 truncate">
                  {card.sub}
                </div>
              )}
            </div>
          ))}
        </section>
      )}

      {/* Full-Width Enterprise Workspace Body */}
      <div className="flex-1 flex flex-col gap-3 min-w-0">{children}</div>
    </div>
  );
}
