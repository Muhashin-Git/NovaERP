"use client";

import React from "react";
import { Search } from "lucide-react";
import type { SetupStatusFilter } from "./DataPrimitives";

interface SetupToolbarProps {
  tabLabel: string;
  statusFilter: SetupStatusFilter;
  onStatusFilterChange: (status: SetupStatusFilter) => void;
  searchQuery: string;
  onSearchQueryChange: (query: string) => void;
  filteredCount: number;
  totalCount: number;
}

const STATUS_OPTIONS: ReadonlyArray<{ value: SetupStatusFilter; label: string }> = [
  { value: "ALL", label: "All" },
  { value: "ACTIVE", label: "Active" },
  { value: "INACTIVE", label: "Inactive" },
];

export function SetupToolbar({
  tabLabel,
  statusFilter,
  onStatusFilterChange,
  searchQuery,
  onSearchQueryChange,
  filteredCount,
  totalCount,
}: SetupToolbarProps) {
  return (
    <div className="px-5 py-4 border-b border-slate-200/75 dark:border-emerald-300/[0.09] flex flex-col md:flex-row md:items-center justify-between gap-3">
      <div className="flex items-center gap-2 flex-wrap">
        {STATUS_OPTIONS.map((opt) => (
          <button
            key={opt.value}
            type="button"
            onClick={() => onStatusFilterChange(opt.value)}
            className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold transition-all ${
              statusFilter === opt.value
                ? "bg-indigo-600 dark:bg-emerald-500/25 text-white dark:text-emerald-100 border border-indigo-600 dark:border-emerald-400/40"
                : "surface-subtle text-slate-500 dark:text-emerald-200/65 hover:text-slate-800 dark:hover:text-emerald-100"
            }`}
          >
            {opt.label}
          </button>
        ))}

        <span className="text-[11px] text-slate-400 dark:text-emerald-200/45 ml-1 tabular-nums">
          Showing {filteredCount} of {totalCount} record{totalCount === 1 ? "" : "s"}
        </span>
      </div>

      <div className="relative md:w-72">
        <Search className="h-3.5 w-3.5 text-slate-400 dark:text-emerald-200/55 absolute left-3 top-1/2 -translate-y-1/2" />
        <input
          type="text"
          value={searchQuery}
          onChange={(e) => onSearchQueryChange(e.target.value)}
          placeholder={`Search ${tabLabel}...`}
          className="w-full rounded-xl border border-slate-200/85 dark:border-emerald-300/[0.12] bg-slate-50/80 dark:bg-emerald-300/[0.04] pl-8 pr-3 py-1.5 text-xs text-slate-900 dark:text-emerald-50 placeholder:text-slate-400 dark:placeholder:text-emerald-200/45 focus:bg-white dark:focus:bg-[#0c241e] focus:border-indigo-400 dark:focus:border-emerald-400/50 focus:outline-none transition"
        />
      </div>
    </div>
  );
}
