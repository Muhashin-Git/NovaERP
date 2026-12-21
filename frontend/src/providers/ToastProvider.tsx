"use client";

import React, { createContext, useCallback, useContext, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { AlertCircle, CheckCircle2, Info, X } from "lucide-react";
import { APPLE_MODAL_SPRING, APPLE_TOAST_VARIANTS } from "@/config/motion";

export type ToastVariant = "success" | "info" | "error";

interface ToastItem {
  id: number;
  title: string;
  description?: string;
  variant: ToastVariant;
}

interface ToastContextValue {
  toast: (input: { title: string; description?: string; variant?: ToastVariant }) => void;
}

const ToastContext = createContext<ToastContextValue>({
  toast: () => {},
});

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [items, setItems] = useState<ToastItem[]>([]);

  const dismiss = useCallback((id: number) => {
    setItems((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const toast = useCallback(
    ({
      title,
      description,
      variant = "success",
    }: {
      title: string;
      description?: string;
      variant?: ToastVariant;
    }) => {
      const id = Date.now() + Math.floor(Math.random() * 1000);
      setItems((prev) => [...prev.slice(-3), { id, title, description, variant }]);
      setTimeout(() => dismiss(id), 3600);
    },
    [dismiss]
  );

  return (
    <ToastContext.Provider value={{ toast }}>
      {children}
      <div
        aria-live="polite"
        className="pointer-events-none fixed bottom-5 right-5 z-[100] flex flex-col gap-2.5 w-full max-w-[360px] px-4 sm:px-0"
      >
        <AnimatePresence initial={false}>
          {items.map((item) => {
            const Icon =
              item.variant === "error"
                ? AlertCircle
                : item.variant === "info"
                ? Info
                : CheckCircle2;
            const iconStyle =
              item.variant === "error"
                ? "bg-rose-50 dark:bg-rose-500/15 text-rose-600 dark:text-rose-300 border-rose-200/80 dark:border-rose-400/30"
                : item.variant === "info"
                ? "bg-indigo-50 dark:bg-teal-500/15 text-indigo-600 dark:text-teal-300 border-indigo-200/80 dark:border-teal-400/30"
                : "bg-emerald-50 dark:bg-emerald-500/15 text-emerald-600 dark:text-emerald-300 border-emerald-200/80 dark:border-emerald-400/30";

            return (
              <motion.div
                key={item.id}
                layout
                variants={APPLE_TOAST_VARIANTS}
                initial="hidden"
                animate="visible"
                exit="exit"
                transition={{ layout: APPLE_MODAL_SPRING }}
                className="pointer-events-auto relative flex items-start gap-3 rounded-2xl glass-elevated px-3.5 py-3 overflow-hidden will-change-transform"
              >
                <div className="top-sheen" />
                <span
                  className={`mt-0.5 h-7 w-7 rounded-xl border flex items-center justify-center shrink-0 ${iconStyle}`}
                >
                  <Icon className="h-3.5 w-3.5" />
                </span>
                <div className="min-w-0 flex-1">
                  <div className="text-[12.5px] font-semibold text-slate-900 dark:text-emerald-50 leading-snug">
                    {item.title}
                  </div>
                  {item.description && (
                    <div className="text-[11.5px] text-slate-500 dark:text-emerald-100/65 mt-0.5 leading-snug">
                      {item.description}
                    </div>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => dismiss(item.id)}
                  aria-label="Dismiss notification"
                  className="p-1 rounded-lg text-slate-400 hover:text-slate-700 dark:text-emerald-200/50 dark:hover:text-emerald-100 hover:bg-slate-100 dark:hover:bg-emerald-300/[0.08] transition"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </motion.div>
            );
          })}
        </AnimatePresence>
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  return useContext(ToastContext);
}
