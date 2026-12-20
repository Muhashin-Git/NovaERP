"use client";

import React from "react";
import { Trash2 } from "lucide-react";
import type { DeleteTarget } from "../types";

interface DeleteConfirmModalProps {
  target: DeleteTarget | null;
  singularLabel: string;
  onCancel: () => void;
  onConfirm: () => void;
}

export function DeleteConfirmModal({
  target,
  singularLabel,
  onCancel,
  onConfirm,
}: DeleteConfirmModalProps) {
  if (!target) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/55 backdrop-blur-sm p-4"
      onClick={onCancel}
    >
      <div
        className="glass-elevated w-full max-w-md rounded-2xl p-5 space-y-4"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start gap-3">
          <span className="h-9 w-9 rounded-xl bg-rose-50 dark:bg-rose-500/15 border border-rose-200/80 dark:border-rose-400/25 flex items-center justify-center text-rose-600 dark:text-rose-300 shrink-0">
            <Trash2 className="h-4 w-4" />
          </span>
          <div>
            <h3 className="text-sm font-bold text-slate-950 dark:text-white">
              Delete {singularLabel}?
            </h3>
            <p className="text-xs text-slate-500 dark:text-emerald-200/65 mt-1 leading-relaxed">
              Are you sure you want to permanently delete{" "}
              <span className="font-semibold text-slate-800 dark:text-emerald-100">
                {target.label}
              </span>
              ? This action cannot be undone.
            </p>
          </div>
        </div>

        <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-200/75 dark:border-emerald-300/[0.1]">
          <button
            type="button"
            onClick={onCancel}
            className="rounded-xl border border-slate-200/90 dark:border-emerald-300/[0.15] px-3.5 py-2 text-xs font-semibold text-slate-700 dark:text-emerald-100 hover:bg-slate-100 dark:hover:bg-emerald-300/[0.08] transition"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className="inline-flex items-center gap-1.5 rounded-xl bg-rose-600 hover:bg-rose-500 px-3.5 py-2 text-xs font-semibold text-white transition"
          >
            Delete
          </button>
        </div>
      </div>
    </div>
  );
}
