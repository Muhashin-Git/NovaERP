"use client";

import React from "react";
import { AnimatePresence, motion } from "framer-motion";
import { AlertTriangle, Check, Loader2, Sparkles, Trash2, X } from "lucide-react";
import {
  APPLE_BACKDROP_VARIANTS,
  APPLE_EASE,
  APPLE_MODAL_VARIANTS,
} from "@/config/motion";
import { ModalPortal } from "./ModalPortal";

export type ModalSize = "sm" | "md" | "lg";

const MODAL_SIZE_CLASS: Record<ModalSize, string> = {
  sm: "max-w-[440px]",
  md: "max-w-[600px]",
  lg: "max-w-[920px]",
};

interface FormModalDialogProps {
  open: boolean;
  size?: "md" | "lg";
  title: string;
  isEditing: boolean;
  moduleLabel: string;
  tabLabel: string;
  tableBadge?: string;
  icon: React.ComponentType<{ className?: string }>;
  isSaving?: boolean;
  submitLabel: string;
  formError?: string | null;
  onClose: () => void;
  onSubmit: (e: React.FormEvent) => void;
  children: React.ReactNode;
}

export function FormModalDialog({
  open,
  size = "md",
  title,
  isEditing,
  moduleLabel,
  tabLabel,
  tableBadge,
  icon: Icon,
  isSaving = false,
  submitLabel,
  formError,
  onClose,
  onSubmit,
  children,
}: FormModalDialogProps) {
  return (
    <ModalPortal>
      <AnimatePresence>
        {open && (
          <motion.div
            variants={APPLE_BACKDROP_VARIANTS}
            initial="hidden"
            animate="visible"
            exit="exit"
            className="fixed inset-0 z-[70] flex items-center justify-center bg-slate-950/50 dark:bg-[#010906]/75 backdrop-blur-md p-4 sm:p-6"
            onClick={onClose}
          >
            <motion.div
              variants={APPLE_MODAL_VARIANTS}
              initial="hidden"
              animate="visible"
              exit="exit"
              role="dialog"
              aria-modal="true"
              className={`relative glass-elevated w-full ${MODAL_SIZE_CLASS[size]} rounded-[22px] overflow-hidden max-h-[88vh] flex flex-col will-change-transform shadow-[0_32px_90px_-20px_rgba(15,23,42,0.32),0_0_0_1px_rgba(255,255,255,0.65)_inset] dark:shadow-[0_36px_100px_-20px_rgba(0,0,0,0.92),0_0_0_1px_rgba(110,231,183,0.1)_inset]`}
              onClick={(e) => e.stopPropagation()}
            >
              <div className="top-sheen" />

              {/* Sticky Frosted Header */}
              <div className="shrink-0 px-6 py-4 bg-gradient-to-b from-slate-50/90 to-white/70 dark:from-emerald-300/[0.05] dark:to-transparent border-b border-slate-200/80 dark:border-emerald-300/[0.11] flex items-center justify-between gap-4">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="relative shrink-0">
                    <div className="pointer-events-none absolute -inset-0.5 rounded-xl bg-indigo-500/15 dark:bg-emerald-400/20 blur-sm" />
                    <span className="relative h-10 w-10 rounded-xl bg-gradient-to-br from-indigo-50 to-white dark:from-emerald-500/20 dark:to-emerald-500/5 border border-indigo-200/80 dark:border-emerald-400/30 flex items-center justify-center text-indigo-600 dark:text-emerald-300 shadow-xs">
                      <Icon className="h-4.5 w-4.5" />
                    </span>
                  </div>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="text-[15px] font-bold tracking-tight text-slate-950 dark:text-white truncate">
                        {title}
                      </h2>
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-semibold border ${
                          isEditing
                            ? "bg-amber-50 dark:bg-amber-500/15 border-amber-200/80 dark:border-amber-400/30 text-amber-700 dark:text-amber-200"
                            : "bg-indigo-50 dark:bg-emerald-500/15 border-indigo-200/80 dark:border-emerald-400/30 text-indigo-700 dark:text-emerald-200"
                        }`}
                      >
                        {isEditing ? "Editing" : "New Record"}
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5 mt-0.5 text-[11px] text-slate-500 dark:text-emerald-200/60">
                      <span>{moduleLabel}</span>
                      <span className="opacity-45">·</span>
                      <span>{tabLabel}</span>
                      {tableBadge && (
                        <>
                          <span className="opacity-45">·</span>
                          <span className="rounded bg-slate-100 dark:bg-emerald-300/[0.08] px-1.5 py-px font-mono text-[10px] font-semibold text-slate-600 dark:text-emerald-200/80">
                            {tableBadge}
                          </span>
                        </>
                      )}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <kbd className="hidden sm:inline-flex kbd-chip">ESC</kbd>
                  <button
                    type="button"
                    onClick={onClose}
                    aria-label="Close modal"
                    className="h-8 w-8 rounded-xl border border-transparent hover:border-slate-200/80 dark:hover:border-emerald-300/[0.14] flex items-center justify-center text-slate-400 hover:text-slate-700 dark:hover:text-emerald-100 hover:bg-slate-100/90 dark:hover:bg-emerald-300/[0.08] transition"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              </div>

              {/* Scrollable Body + Sticky Frosted Action Footer */}
              <form onSubmit={onSubmit} className="flex-1 min-h-0 flex flex-col">
                <div className="flex-1 overflow-y-auto px-6 py-5 space-y-5">
                  <AnimatePresence initial={false}>
                    {formError && (
                      <motion.div
                        initial={{ opacity: 0, y: -6, scale: 0.98 }}
                        animate={{ opacity: 1, y: 0, scale: 1 }}
                        exit={{ opacity: 0, y: -4, scale: 0.98 }}
                        transition={{ duration: 0.2, ease: APPLE_EASE }}
                        className="rounded-xl border border-rose-200/90 dark:border-rose-500/30 bg-rose-50/90 dark:bg-rose-500/10 px-3.5 py-2.5 text-xs font-medium text-rose-700 dark:text-rose-200 flex items-center gap-2.5 shadow-xs"
                      >
                        <AlertTriangle className="h-4 w-4 shrink-0" />
                        <span>{formError}</span>
                      </motion.div>
                    )}
                  </AnimatePresence>

                  {children}
                </div>

                <div className="shrink-0 px-6 py-3.5 border-t border-slate-200/80 dark:border-emerald-300/[0.11] bg-slate-50/85 dark:bg-[#061813]/85 backdrop-blur-md flex items-center justify-between gap-3">
                  <div className="hidden sm:flex items-center gap-2 text-[11px] text-slate-400 dark:text-emerald-200/50">
                    <Sparkles className="h-3 w-3 text-indigo-500/70 dark:text-emerald-400/70" />
                    <span>Fields marked * are required</span>
                  </div>
                  <div className="flex items-center gap-2.5 ml-auto">
                    <button
                      type="button"
                      disabled={isSaving}
                      onClick={onClose}
                      className="rounded-xl border border-slate-200/90 dark:border-emerald-300/[0.15] bg-white/90 dark:bg-emerald-300/[0.05] hover:bg-slate-100/90 dark:hover:bg-emerald-300/[0.1] px-4 py-2 text-xs font-semibold text-slate-700 dark:text-emerald-100 disabled:opacity-50 transition"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={isSaving}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-b from-indigo-600 to-indigo-700 hover:from-indigo-500 hover:to-indigo-600 dark:from-emerald-500 dark:to-[#006A4E] dark:hover:from-emerald-400 dark:hover:to-emerald-600 disabled:opacity-60 px-4 py-2 text-xs font-semibold text-white shadow-luminous dark:shadow-luminous-emerald transition"
                    >
                      {isSaving ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <Check className="h-3.5 w-3.5" />
                      )}
                      {submitLabel}
                    </button>
                  </div>
                </div>
              </form>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </ModalPortal>
  );
}

interface ConfirmDialogProps {
  open: boolean;
  title: string;
  description: React.ReactNode;
  confirmLabel?: string;
  cancelLabel?: string;
  isLoading?: boolean;
  icon?: React.ComponentType<{ className?: string }>;
  onCancel: () => void;
  onConfirm: () => void;
}

export function ConfirmDialog({
  open,
  title,
  description,
  confirmLabel = "Delete",
  cancelLabel = "Cancel",
  isLoading = false,
  icon: Icon = Trash2,
  onCancel,
  onConfirm,
}: ConfirmDialogProps) {
  return (
    <ModalPortal>
      <AnimatePresence>
        {open && (
          <motion.div
            variants={APPLE_BACKDROP_VARIANTS}
            initial="hidden"
            animate="visible"
            exit="exit"
            className="fixed inset-0 z-[70] flex items-center justify-center bg-slate-950/50 dark:bg-[#010906]/75 backdrop-blur-md p-4"
            onClick={() => !isLoading && onCancel()}
          >
            <motion.div
              variants={APPLE_MODAL_VARIANTS}
              initial="hidden"
              animate="visible"
              exit="exit"
              role="alertdialog"
              aria-modal="true"
              className="relative glass-elevated w-full max-w-[440px] rounded-[22px] overflow-hidden will-change-transform shadow-[0_32px_90px_-20px_rgba(15,23,42,0.32),0_0_0_1px_rgba(255,255,255,0.65)_inset] dark:shadow-[0_36px_100px_-20px_rgba(0,0,0,0.92),0_0_0_1px_rgba(110,231,183,0.1)_inset]"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="top-sheen" />
              <div className="p-6 flex items-start gap-3.5">
                <div className="relative shrink-0">
                  <div className="pointer-events-none absolute -inset-1 rounded-xl bg-rose-500/20 blur-sm" />
                  <span className="relative h-10 w-10 rounded-xl bg-rose-50 dark:bg-rose-500/15 border border-rose-200/80 dark:border-rose-400/30 flex items-center justify-center text-rose-600 dark:text-rose-300">
                    <Icon className="h-4.5 w-4.5" />
                  </span>
                </div>
                <div className="min-w-0">
                  <h3 className="text-[15px] font-bold tracking-tight text-slate-950 dark:text-white">
                    {title}
                  </h3>
                  <div className="text-xs text-slate-500 dark:text-emerald-200/65 mt-1.5 leading-relaxed">
                    {description}
                  </div>
                </div>
              </div>

              <div className="px-6 py-3.5 bg-slate-50/85 dark:bg-[#061813]/85 border-t border-slate-200/75 dark:border-emerald-300/[0.1] flex items-center justify-end gap-2.5">
                <button
                  type="button"
                  disabled={isLoading}
                  onClick={onCancel}
                  className="rounded-xl border border-slate-200/90 dark:border-emerald-300/[0.15] bg-white/90 dark:bg-emerald-300/[0.05] hover:bg-slate-100 dark:hover:bg-emerald-300/[0.1] px-4 py-2 text-xs font-semibold text-slate-700 dark:text-emerald-100 disabled:opacity-50 transition"
                >
                  {cancelLabel}
                </button>
                <button
                  type="button"
                  disabled={isLoading}
                  onClick={onConfirm}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-b from-rose-500 to-rose-600 hover:from-rose-400 hover:to-rose-500 disabled:opacity-60 px-4 py-2 text-xs font-semibold text-white shadow-sm transition"
                >
                  {isLoading ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Icon className="h-3.5 w-3.5" />
                  )}
                  {confirmLabel}
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </ModalPortal>
  );
}
