"use client";

import React from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Moon, Sun } from "lucide-react";
import { useTheme } from "@/components/ThemeProvider";

export default function ThemeToggle({ compact = false }: { compact?: boolean }) {
  const { theme, toggleTheme } = useTheme();
  const isDark = theme === "dark";

  return (
    <button
      type="button"
      onClick={toggleTheme}
      aria-label="Toggle Light or Dark Mode"
      title={isDark ? "Switch to Light Mode" : "Switch to Dark Mode"}
      className={`group inline-flex items-center gap-2 border backdrop-blur-xl transition-all duration-200 ${
        compact ? "p-2 rounded-xl" : "px-3.5 py-1.5 rounded-full"
      } bg-white/85 dark:bg-emerald-300/[0.08] border-slate-200/85 dark:border-emerald-300/[0.16] text-slate-600 dark:text-emerald-100 hover:border-indigo-300/80 dark:hover:border-emerald-400/40 hover:bg-white dark:hover:bg-emerald-300/[0.14] shadow-sm`}
    >
      <span className="relative flex h-4 w-4 items-center justify-center overflow-hidden">
        <AnimatePresence mode="wait" initial={false}>
          {isDark ? (
            <motion.span
              key="sun"
              initial={{ y: 10, opacity: 0, rotate: -45 }}
              animate={{ y: 0, opacity: 1, rotate: 0 }}
              exit={{ y: -10, opacity: 0, rotate: 45 }}
              transition={{ duration: 0.18 }}
            >
              <Sun className="h-4 w-4 text-amber-400" />
            </motion.span>
          ) : (
            <motion.span
              key="moon"
              initial={{ y: 10, opacity: 0, rotate: 45 }}
              animate={{ y: 0, opacity: 1, rotate: 0 }}
              exit={{ y: -10, opacity: 0, rotate: -45 }}
              transition={{ duration: 0.18 }}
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
