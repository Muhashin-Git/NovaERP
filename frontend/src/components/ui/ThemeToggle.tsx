"use client";

import React from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Moon, Sun } from "lucide-react";
import { APPLE_MODAL_SPRING } from "@/config/motion";
import { useTheme } from "@/providers/ThemeProvider";

export default function ThemeToggle({ compact = false }: { compact?: boolean }) {
  const { theme, toggleTheme } = useTheme();
  const isDark = theme === "dark";

  return (
    <button
      type="button"
      onClick={toggleTheme}
      aria-label={isDark ? "Switch to light mode" : "Switch to dark mode"}
      title={isDark ? "Switch to Light Mode (Alt+T)" : "Switch to Dark Mode (Alt+T)"}
      className={`group inline-flex items-center justify-center gap-2 border backdrop-blur-xl transition-all duration-200 ${
        compact ? "h-9 w-9 rounded-xl" : "px-3.5 py-1.5 rounded-full"
      } bg-white/90 dark:bg-emerald-300/[0.06] border-slate-200/85 dark:border-emerald-300/[0.14] text-slate-600 dark:text-emerald-100 hover:border-indigo-300/80 dark:hover:border-emerald-400/40 hover:bg-white dark:hover:bg-emerald-300/[0.12] hover:text-slate-900 dark:hover:text-white shadow-xs`}
    >
      <span className="relative flex h-4 w-4 items-center justify-center overflow-hidden">
        <AnimatePresence mode="wait" initial={false}>
          {isDark ? (
            <motion.span
              key="sun"
              initial={{ y: 10, opacity: 0, rotate: -45, scale: 0.8 }}
              animate={{ y: 0, opacity: 1, rotate: 0, scale: 1 }}
              exit={{ y: -10, opacity: 0, rotate: 45, scale: 0.8 }}
              transition={APPLE_MODAL_SPRING}
            >
              <Sun className="h-4 w-4 text-amber-400" />
            </motion.span>
          ) : (
            <motion.span
              key="moon"
              initial={{ y: 10, opacity: 0, rotate: 45, scale: 0.8 }}
              animate={{ y: 0, opacity: 1, rotate: 0, scale: 1 }}
              exit={{ y: -10, opacity: 0, rotate: -45, scale: 0.8 }}
              transition={APPLE_MODAL_SPRING}
            >
              <Moon className="h-4 w-4 text-indigo-600" />
            </motion.span>
          )}
        </AnimatePresence>
      </span>
      {!compact && <span className="text-xs font-medium">{isDark ? "Dark" : "Light"}</span>}
    </button>
  );
}
