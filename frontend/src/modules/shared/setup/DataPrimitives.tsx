"use client";

import React from "react";
import { Pencil, Plus, Trash2 } from "lucide-react";

export type SetupStatusFilter = "ALL" | "ACTIVE" | "INACTIVE";

export interface EmptyTabMeta {
  label: string;
  singular: string;
  description: string;
  icon: React.ComponentType<{ className?: string }>;
}

export function StatusBadge({ active }: { active: number }) {
  return active === 1 ? (
    <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 dark:bg-emerald-500/15 border border-emerald-200/80 dark:border-emerald-400/30 px-2.5 py-0.5 text-[10.5px] font-semibold text-emerald-700 dark:text-emerald-300">
      <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
      Active
    </span>
  ) : (
    <span className="inline-flex items-center gap-1.5 rounded-full bg-slate-100 dark:bg-slate-500/15 border border-slate-200/80 dark:border-slate-400/25 px-2.5 py-0.5 text-[10.5px] font-semibold text-slate-600 dark:text-slate-300">
      <span className="h-1.5 w-1.5 rounded-full bg-slate-400" />
      Inactive
    </span>
  );
}

export function BoolPill({
  value,
  yesLabel = "Yes",
  noLabel = "No",
}: {
  value: number;
  yesLabel?: string;
  noLabel?: string;
}) {
  return value === 1 ? (
    <span className="inline-flex items-center rounded-md bg-indigo-50 dark:bg-emerald-500/15 border border-indigo-200/75 dark:border-emerald-400/25 px-2 py-0.5 text-[10.5px] font-semibold text-indigo-700 dark:text-emerald-200">
      {yesLabel}
    </span>
  ) : (
    <span className="inline-flex items-center rounded-md bg-slate-100 dark:bg-emerald-300/[0.06] border border-slate-200/75 dark:border-emerald-300/[0.1] px-2 py-0.5 text-[10.5px] font-medium text-slate-500 dark:text-emerald-200/55">
      {noLabel}
    </span>
  );
}

export function RowActions({
  onEdit,
  onDelete,
}: {
  onEdit: () => void;
  onDelete: () => void;
}) {
  return (
    <div className="inline-flex items-center justify-end gap-1">
      <button
        type="button"
        onClick={onEdit}
        title="Edit"
        className="h-7 w-7 rounded-lg inline-flex items-center justify-center text-slate-500 dark:text-emerald-200/65 hover:text-indigo-600 dark:hover:text-emerald-200 hover:bg-indigo-50 dark:hover:bg-emerald-500/15 transition"
      >
        <Pencil className="h-3.5 w-3.5" />
      </button>
      <button
        type="button"
        onClick={onDelete}
        title="Delete"
        className="h-7 w-7 rounded-lg inline-flex items-center justify-center text-slate-500 dark:text-emerald-200/65 hover:text-rose-600 dark:hover:text-rose-300 hover:bg-rose-50 dark:hover:bg-rose-500/15 transition"
      >
        <Trash2 className="h-3.5 w-3.5" />
      </button>
    </div>
  );
}

export function EmptyTableRow({
  colSpan,
  tab,
  hasQuery,
  onCreate,
}: {
  colSpan: number;
  tab: EmptyTabMeta;
  hasQuery: boolean;
  onCreate: () => void;
}) {
  const Icon = tab.icon;
  return (
    <tr>
      <td colSpan={colSpan} className="px-6 py-14 text-center">
        <div className="max-w-md mx-auto space-y-3">
          <div className="mx-auto h-11 w-11 rounded-xl surface-subtle flex items-center justify-center text-indigo-600 dark:text-emerald-300">
            <Icon className="h-5 w-5" />
          </div>
          <div className="text-sm font-semibold text-slate-900 dark:text-emerald-50">
            {hasQuery ? `No matching ${tab.label} records` : `No ${tab.label} records yet`}
          </div>
          <p className="text-xs text-slate-500 dark:text-emerald-200/60 leading-relaxed">
            {hasQuery ? "Try adjusting your search query or status filter." : tab.description}
          </p>
          {!hasQuery && (
            <div className="pt-1">
              <button
                type="button"
                onClick={onCreate}
                className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-b from-indigo-600 to-indigo-700 hover:from-indigo-500 hover:to-indigo-600 dark:from-emerald-500 dark:to-[#006A4E] dark:hover:from-emerald-400 dark:hover:to-emerald-600 px-3.5 py-2 text-xs font-semibold text-white shadow-luminous dark:shadow-luminous-emerald transition"
              >
                <Plus className="h-3.5 w-3.5" />
                Add First {tab.singular}
              </button>
            </div>
          )}
        </div>
      </td>
    </tr>
  );
}
