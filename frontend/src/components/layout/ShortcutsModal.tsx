"use client";

import React from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Keyboard, X } from "lucide-react";
import {
  APPLE_BACKDROP_VARIANTS,
  APPLE_MODAL_VARIANTS,
} from "@/config/motion";
import { ModalPortal } from "@/components/ui/ModalPortal";
import { useAccess } from "@/providers/AccessProvider";

const GLOBAL_SHORTCUTS = [
  { keys: ["Ctrl", "K"], label: "Open Command Palette" },
  { keys: ["Ctrl", "B"], label: "Collapse / Expand Sidebar" },
  { keys: ["Ctrl", "/"], label: "Filter Left Navigation Menu & T-Codes" },
  { keys: ["Alt", "C"], label: "Toggle Floating Live Chat Dock" },
  { keys: ["Alt", "T"], label: "Toggle Light / Dark Theme" },
  { keys: ["?"], label: "Show Keyboard Shortcuts" },
  { keys: ["Esc"], label: "Close Active Modal or Menu" },
];

export default function ShortcutsModal({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const { allowedNavItems } = useAccess();
  return (
    <ModalPortal>
      <AnimatePresence>
        {open && (
          <motion.div
            variants={APPLE_BACKDROP_VARIANTS}
            initial="hidden"
            animate="visible"
            exit="exit"
            onClick={onClose}
            className="fixed inset-0 z-[70] bg-slate-950/45 dark:bg-[#010906]/70 backdrop-blur-md flex items-center justify-center p-4"
          >
          <motion.div
            variants={APPLE_MODAL_VARIANTS}
            initial="hidden"
            animate="visible"
            exit="exit"
            role="dialog"
            aria-modal="true"
            onClick={(e) => e.stopPropagation()}
            className="relative w-full max-w-[520px] rounded-[22px] glass-elevated overflow-hidden will-change-transform shadow-[0_32px_90px_-20px_rgba(15,23,42,0.32),0_0_0_1px_rgba(255,255,255,0.65)_inset] dark:shadow-[0_36px_100px_-20px_rgba(0,0,0,0.92),0_0_0_1px_rgba(110,231,183,0.1)_inset]"
          >
            <div className="top-sheen" />
            <div className="px-5 py-4 border-b border-slate-200/75 dark:border-emerald-300/[0.10] flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <span className="h-8 w-8 rounded-xl bg-indigo-50 dark:bg-emerald-500/15 border border-indigo-200/70 dark:border-emerald-400/25 flex items-center justify-center text-indigo-600 dark:text-emerald-300">
                  <Keyboard className="h-4 w-4" />
                </span>
                <div>
                  <h3 className="text-sm font-bold text-slate-900 dark:text-emerald-50">
                    Keyboard Shortcuts
                  </h3>
                  <p className="text-[11px] text-slate-500 dark:text-emerald-100/60">
                    Navigate NovaERP Commerce OS effortlessly
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:text-emerald-200/60 dark:hover:text-emerald-100 hover:bg-slate-100 dark:hover:bg-emerald-300/[0.08] transition"
                aria-label="Close shortcuts"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="p-5 space-y-5 max-h-[70vh] overflow-y-auto">
              <div>
                <div className="text-[10.5px] font-semibold uppercase tracking-[0.08em] text-slate-400 dark:text-emerald-200/50 mb-2.5">
                  Global Controls
                </div>
                <div className="space-y-1.5">
                  {GLOBAL_SHORTCUTS.map((item) => (
                    <div
                      key={item.label}
                      className="flex items-center justify-between gap-3 rounded-xl px-3 py-2 surface-subtle text-xs"
                    >
                      <span className="text-slate-700 dark:text-emerald-100/85 font-medium">
                        {item.label}
                      </span>
                      <div className="flex items-center gap-1">
                        {item.keys.map((k, idx) => (
                          <React.Fragment key={k}>
                            {idx > 0 && (
                              <span className="text-[10px] text-slate-400 dark:text-emerald-200/45">
                                +
                              </span>
                            )}
                            <kbd className="kbd-chip min-w-[22px]">{k}</kbd>
                          </React.Fragment>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div>
                <div className="text-[10.5px] font-semibold uppercase tracking-[0.08em] text-slate-400 dark:text-emerald-200/50 mb-2.5">
                  Fast Navigation (Go To)
                </div>
                <div className="space-y-1.5">
                  {allowedNavItems.map((item) => (
                    <div
                      key={item.href}
                      className="flex items-center justify-between gap-3 rounded-xl px-3 py-2 surface-subtle text-xs"
                    >
                      <span className="text-slate-700 dark:text-emerald-100/85 font-medium">
                        Go to {item.label}
                      </span>
                      <div className="flex items-center gap-1">
                        {item.shortcut.split(" ").map((k, idx) => (
                          <React.Fragment key={k}>
                            {idx > 0 && (
                              <span className="text-[10px] text-slate-400 dark:text-emerald-200/45">
                                +
                              </span>
                            )}
                            <kbd className="kbd-chip min-w-[22px]">{k}</kbd>
                          </React.Fragment>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </motion.div>
        </motion.div>
        )}
      </AnimatePresence>
    </ModalPortal>
  );
}
