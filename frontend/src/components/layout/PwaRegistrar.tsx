"use client";

import React, { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  PlusSquare,
  RefreshCw,
  Share,
  Smartphone,
  Sparkles,
  X,
} from "lucide-react";
import { ModalPortal } from "@/components/ui/ModalPortal";
import {
  APPLE_BACKDROP_VARIANTS,
  APPLE_MODAL_VARIANTS,
  APPLE_TOAST_VARIANTS,
} from "@/config/motion";
import { usePwa } from "@/providers/PwaProvider";
import { useToast } from "@/providers/ToastProvider";

export function PwaRegistrar() {
  const {
    isOnline,
    updateAvailable,
    applyUpdate,
    iosGuideOpen,
    setIosGuideOpen,
  } = usePwa();
  const { toast } = useToast();
  const [updateDismissed, setUpdateDismissed] = useState(false);
  const prevOnlineRef = useRef<boolean | null>(null);

  // Notify users on real connectivity transitions (never on initial mount)
  useEffect(() => {
    if (prevOnlineRef.current === null) {
      prevOnlineRef.current = isOnline;
      return;
    }
    if (prevOnlineRef.current !== isOnline) {
      prevOnlineRef.current = isOnline;
      if (!isOnline) {
        toast({
          title: "Working offline",
          description: "Cached views & POS offline receipt queue remain active.",
          variant: "info",
        });
      } else {
        toast({
          title: "Connection restored",
          description: "Back online — queued updates can now sync.",
          variant: "success",
        });
      }
    }
  }, [isOnline, toast]);

  useEffect(() => {
    if (!iosGuideOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setIosGuideOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [iosGuideOpen, setIosGuideOpen]);

  return (
    <>
      {/* Non-intrusive Service Worker update pill */}
      <AnimatePresence>
        {updateAvailable && !updateDismissed && (
          <motion.div
            variants={APPLE_TOAST_VARIANTS}
            initial="hidden"
            animate="visible"
            exit="exit"
            role="status"
            aria-live="polite"
            className="fixed bottom-5 left-5 z-[95] max-w-[340px] rounded-2xl glass-elevated px-3.5 py-3 overflow-hidden shadow-lg"
          >
            <div className="top-sheen" />
            <div className="flex items-start gap-3">
              <span className="mt-0.5 h-8 w-8 rounded-xl bg-indigo-50 dark:bg-emerald-500/15 border border-indigo-200/80 dark:border-emerald-400/30 text-indigo-600 dark:text-emerald-300 flex items-center justify-center shrink-0">
                <Sparkles className="h-4 w-4" />
              </span>
              <div className="min-w-0 flex-1">
                <div className="text-[12.5px] font-semibold text-slate-900 dark:text-emerald-50 leading-snug">
                  NovaERP update ready
                </div>
                <div className="text-[11px] text-slate-500 dark:text-emerald-100/65 mt-0.5 leading-snug">
                  Reload to activate the latest release and offline cache.
                </div>
                <div className="mt-2.5 flex items-center gap-2">
                  <button
                    type="button"
                    onClick={applyUpdate}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-gradient-to-b from-indigo-600 to-indigo-700 dark:from-emerald-500 dark:to-[#006A4E] px-2.5 py-1.5 text-[11px] font-semibold text-white shadow-xs hover:brightness-105 transition"
                  >
                    <RefreshCw className="h-3 w-3" />
                    Refresh now
                  </button>
                  <button
                    type="button"
                    onClick={() => setUpdateDismissed(true)}
                    className="rounded-lg px-2 py-1.5 text-[11px] font-medium text-slate-500 dark:text-emerald-200/65 hover:text-slate-800 dark:hover:text-emerald-100 hover:bg-slate-100 dark:hover:bg-emerald-300/[0.08] transition"
                  >
                    Later
                  </button>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setUpdateDismissed(true)}
                aria-label="Dismiss update notification"
                className="p-1 rounded-lg text-slate-400 hover:text-slate-700 dark:text-emerald-200/50 dark:hover:text-emerald-100 hover:bg-slate-100 dark:hover:bg-emerald-300/[0.08] transition"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* iOS Safari Add to Home Screen Guide */}
      <ModalPortal>
        <AnimatePresence>
          {iosGuideOpen && (
            <motion.div
              variants={APPLE_BACKDROP_VARIANTS}
              initial="hidden"
              animate="visible"
              exit="exit"
              onClick={() => setIosGuideOpen(false)}
              className="fixed inset-0 z-[90] bg-slate-950/45 dark:bg-[#010906]/70 backdrop-blur-md flex items-center justify-center p-4"
            >
              <motion.div
                variants={APPLE_MODAL_VARIANTS}
                initial="hidden"
                animate="visible"
                exit="exit"
                role="dialog"
                aria-modal="true"
                aria-labelledby="ios-pwa-title"
                onClick={(e) => e.stopPropagation()}
                className="relative w-full max-w-sm rounded-3xl glass-elevated p-6 overflow-hidden space-y-5"
              >
                <div className="top-sheen" />
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <span className="h-10 w-10 rounded-2xl bg-gradient-to-br from-indigo-600 via-indigo-500 to-sky-500 dark:from-[#006A4E] dark:via-emerald-600 dark:to-teal-500 text-white flex items-center justify-center shadow-sm shrink-0">
                      <Smartphone className="h-5 w-5" />
                    </span>
                    <div>
                      <h2
                        id="ios-pwa-title"
                        className="text-sm font-bold text-slate-900 dark:text-emerald-50"
                      >
                        Install NovaERP on iOS
                      </h2>
                      <p className="text-[11px] text-slate-500 dark:text-emerald-200/60 mt-0.5">
                        Launch full-screen directly from your Home Screen
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setIosGuideOpen(false)}
                    aria-label="Close install instructions"
                    className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:text-emerald-200/60 dark:hover:text-emerald-100 hover:bg-slate-100 dark:hover:bg-emerald-300/[0.08] transition"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>

                <ol className="space-y-3 text-xs text-slate-600 dark:text-emerald-100/80">
                  <li className="flex items-start gap-3 rounded-xl surface-subtle p-3">
                    <span className="h-7 w-7 rounded-lg bg-indigo-50 dark:bg-emerald-500/15 border border-indigo-200/75 dark:border-emerald-400/25 text-indigo-600 dark:text-emerald-300 flex items-center justify-center shrink-0">
                      <Share className="h-3.5 w-3.5" />
                    </span>
                    <div className="leading-snug">
                      <span className="font-semibold text-slate-900 dark:text-emerald-50">
                        1. Tap Share
                      </span>{" "}
                      in Safari&apos;s bottom or top toolbar.
                    </div>
                  </li>
                  <li className="flex items-start gap-3 rounded-xl surface-subtle p-3">
                    <span className="h-7 w-7 rounded-lg bg-indigo-50 dark:bg-emerald-500/15 border border-indigo-200/75 dark:border-emerald-400/25 text-indigo-600 dark:text-emerald-300 flex items-center justify-center shrink-0">
                      <PlusSquare className="h-3.5 w-3.5" />
                    </span>
                    <div className="leading-snug">
                      <span className="font-semibold text-slate-900 dark:text-emerald-50">
                        2. Select &ldquo;Add to Home Screen&rdquo;
                      </span>{" "}
                      and tap <span className="font-semibold">Add</span> to install.
                    </div>
                  </li>
                </ol>

                <button
                  type="button"
                  onClick={() => setIosGuideOpen(false)}
                  className="w-full rounded-xl bg-gradient-to-b from-indigo-600 to-indigo-700 dark:from-emerald-500 dark:to-[#006A4E] py-2.5 text-xs font-semibold text-white shadow-luminous dark:shadow-luminous-emerald hover:brightness-105 transition"
                >
                  Got it
                </button>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>
      </ModalPortal>
    </>
  );
}
