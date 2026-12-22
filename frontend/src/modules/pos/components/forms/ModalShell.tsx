"use client";

import React from "react";
import { AnimatePresence, motion } from "framer-motion";
import { X } from "lucide-react";
import { EASE_CURVE } from "@/config/motion";

export function ModalShell({
  open,
  onClose,
  title,
  subtitle,
  icon,
  badge,
  maxWidth = "max-w-xl",
  footer,
  children,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle: string;
  icon: React.ReactNode;
  badge?: string;
  maxWidth?: string;
  footer?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
          className="fixed inset-0 z-50 bg-slate-950/55 dark:bg-[#010906]/78 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4"
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.97, y: 8 }}
            transition={{ duration: 0.18, ease: EASE_CURVE }}
            onClick={(e) => e.stopPropagation()}
            className={`relative w-full ${maxWidth} rounded-2xl glass-elevated overflow-hidden max-h-[90vh] flex flex-col`}
          >
            <div className="top-sheen" />

            {/* Sticky Header */}
            <div className="px-5 py-3.5 border-b border-slate-200/75 dark:border-emerald-300/[0.10] flex items-center justify-between gap-3 shrink-0 bg-white/60 dark:bg-[#071a14]/60">
              <div className="flex items-center gap-3 min-w-0">
                <span className="h-9 w-9 rounded-xl bg-indigo-50 dark:bg-emerald-500/15 border border-indigo-200/75 dark:border-emerald-400/25 text-indigo-600 dark:text-emerald-300 flex items-center justify-center shrink-0">
                  {icon}
                </span>
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <h3 className="text-sm font-bold text-slate-950 dark:text-white truncate">
                      {title}
                    </h3>
                    {badge && (
                      <span className="rounded-full bg-indigo-50 dark:bg-emerald-500/15 border border-indigo-200/75 dark:border-emerald-400/30 px-2 py-0.5 text-[10px] font-semibold text-indigo-700 dark:text-emerald-200 shrink-0">
                        {badge}
                      </span>
                    )}
                  </div>
                  <p className="text-[11px] text-slate-500 dark:text-emerald-200/60 truncate mt-0.5">
                    {subtitle}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={onClose}
                aria-label="Close modal"
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-800 dark:hover:text-emerald-100 hover:bg-slate-100 dark:hover:bg-emerald-300/10 transition shrink-0"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Scrollable Form Body */}
            <div className="flex-1 overflow-y-auto p-5">{children}</div>

            {/* Optional Sticky Footer */}
            {footer && (
              <div className="px-5 py-3.5 border-t border-slate-200/75 dark:border-emerald-300/[0.10] bg-slate-50/80 dark:bg-[#061712]/90 shrink-0">
                {footer}
              </div>
            )}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
