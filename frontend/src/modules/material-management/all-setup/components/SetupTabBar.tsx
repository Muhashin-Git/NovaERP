"use client";

import React from "react";
import { motion } from "framer-motion";
import { SPRING_NAV_PILL } from "@/config/motion";
import { ALL_SETUP_TABS } from "../constants";
import type { AllSetupTabKey } from "../types";

interface SetupTabBarProps {
  activeTab: AllSetupTabKey;
  tabCounts: Record<AllSetupTabKey, number>;
  onSelectTab: (tab: AllSetupTabKey) => void;
}

export function SetupTabBar({ activeTab, tabCounts, onSelectTab }: SetupTabBarProps) {
  return (
    <div
      role="tablist"
      aria-label="All Setup Master Tabs"
      className="px-4 pt-3 pb-0 border-b border-slate-200/80 dark:border-emerald-300/[0.1] bg-slate-50/70 dark:bg-emerald-300/[0.025] overflow-x-auto"
    >
      <div className="flex items-center gap-1.5 min-w-max">
        {ALL_SETUP_TABS.map((tab, index) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.key;
          const count = tabCounts[tab.key];

          return (
            <button
              key={tab.key}
              role="tab"
              type="button"
              aria-selected={isActive}
              onClick={() => onSelectTab(tab.key)}
              className={`group relative inline-flex items-center gap-2 rounded-t-xl px-4 py-2.5 text-xs font-semibold transition-colors duration-200 ${
                isActive
                  ? "text-indigo-700 dark:text-emerald-200"
                  : "text-slate-600 dark:text-emerald-200/65 hover:text-slate-900 dark:hover:text-emerald-100 hover:bg-white/60 dark:hover:bg-emerald-300/[0.05]"
              }`}
            >
              {isActive && (
                <motion.span
                  layoutId="all-setup-tab-bg"
                  transition={SPRING_NAV_PILL}
                  className="absolute inset-0 rounded-t-xl bg-white dark:bg-[#09201a] shadow-xs"
                />
              )}
              {isActive && (
                <motion.span
                  layoutId="all-setup-tab-indicator"
                  transition={SPRING_NAV_PILL}
                  className="absolute inset-x-0 bottom-0 h-[2px] bg-indigo-600 dark:bg-emerald-400 rounded-full"
                />
              )}
              <span
                className={`relative z-10 inline-flex h-5 w-5 items-center justify-center rounded-md text-[10px] font-bold tabular-nums transition-colors ${
                  isActive
                    ? "bg-indigo-100 dark:bg-emerald-500/20 text-indigo-700 dark:text-emerald-200"
                    : "bg-slate-200/75 dark:bg-emerald-300/[0.08] text-slate-500 dark:text-emerald-200/60"
                }`}
              >
                {index + 1}
              </span>
              <Icon
                className={`relative z-10 h-3.5 w-3.5 transition-colors ${
                  isActive
                    ? "text-indigo-600 dark:text-emerald-300"
                    : "text-slate-400 dark:text-emerald-200/50 group-hover:text-slate-600 dark:group-hover:text-emerald-200/80"
                }`}
              />
              <span className="relative z-10">{tab.label}</span>
              <span
                className={`relative z-10 rounded-full px-1.5 py-0.5 text-[10px] font-semibold tabular-nums transition-colors ${
                  isActive
                    ? "bg-indigo-600 dark:bg-emerald-500/25 text-white dark:text-emerald-100"
                    : "bg-slate-200/80 dark:bg-emerald-300/[0.09] text-slate-600 dark:text-emerald-200/70"
                }`}
              >
                {count}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
