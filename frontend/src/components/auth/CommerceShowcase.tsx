"use client";

import React from "react";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowUpRight, Boxes, Layers, Sparkles, Wallet } from "lucide-react";
import { COMMERCE_MODULES, COMMERCE_MODULE_MAP } from "@/config/commerce";
import { EASE_CURVE, SPRING_SNAPPY } from "@/config/motion";
import { useTheme } from "@/providers/ThemeProvider";
import type { CommerceModuleKey } from "@/types";

interface CommerceShowcaseProps {
  activeModuleId: CommerceModuleKey;
  timezone: string;
  onSelectModule: (id: CommerceModuleKey) => void;
  onPauseCycle: () => void;
}

export default function CommerceShowcase({
  activeModuleId,
  timezone,
  onSelectModule,
  onPauseCycle,
}: CommerceShowcaseProps) {
  const { theme } = useTheme();
  const isDark = theme === "dark";
  const activeModule = COMMERCE_MODULE_MAP[activeModuleId];
  const ActiveIcon = activeModule.icon;

  return (
    <section className="hidden lg:flex lg:col-span-7 relative flex-col justify-between p-8 xl:p-11 overflow-hidden bg-gradient-to-br from-[#eef2ff] via-[#f6f9ff] to-[#e0f2fe] dark:from-[#030e0b] dark:via-[#061c16] dark:to-[#041410] border-r border-slate-200/80 dark:border-emerald-300/[0.09]">
      {/* Architectural Orbs & Dot Grid */}
      <div className="pointer-events-none absolute -top-28 -left-24 h-[440px] w-[440px] rounded-full bg-indigo-500/15 dark:bg-[#006A4E]/35 blur-3xl" />
      <div className="pointer-events-none absolute -bottom-32 right-0 h-[420px] w-[420px] rounded-full bg-sky-400/15 dark:bg-emerald-500/15 blur-3xl" />
      <div
        className="pointer-events-none absolute inset-0 opacity-60 dark:opacity-45"
        style={{
          backgroundImage: isDark
            ? "radial-gradient(rgba(110, 231, 183, 0.10) 1px, transparent 1px)"
            : "radial-gradient(rgba(79, 70, 229, 0.09) 1px, transparent 1px)",
          backgroundSize: "24px 24px",
        }}
      />

      {/* Brand Header */}
      <div className="relative z-10 flex items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="relative">
            <div className="pointer-events-none absolute -inset-1 rounded-2xl bg-indigo-500/25 dark:bg-emerald-500/35 blur-md" />
            <div className="relative h-10 w-10 rounded-2xl bg-gradient-to-br from-indigo-600 via-indigo-500 to-sky-500 dark:from-[#006A4E] dark:via-emerald-600 dark:to-teal-500 flex items-center justify-center shadow-luminous dark:shadow-luminous-emerald ring-1 ring-white/25">
              <Sparkles className="h-5 w-5 text-white" />
            </div>
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="text-[18px] font-bold tracking-tight text-slate-950 dark:text-white">
                NovaERP
              </span>
              <span className="rounded-full bg-white/85 dark:bg-emerald-500/15 border border-indigo-200/80 dark:border-emerald-400/30 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-widest text-indigo-700 dark:text-emerald-200">
                Commerce OS
              </span>
            </div>
            <p className="text-[11.5px] text-slate-500 dark:text-emerald-200/60">
              Inventory · Sales · Payments · E-Commerce
            </p>
          </div>
        </div>

        <div className="inline-flex items-center gap-2 rounded-full bg-white/80 dark:bg-emerald-300/[0.07] border border-slate-200/85 dark:border-emerald-300/[0.14] px-3.5 py-1.5 text-[11px] font-semibold text-slate-700 dark:text-emerald-100 backdrop-blur-xl shadow-xs">
          <span className="relative flex h-2 w-2">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
            <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500 dark:bg-emerald-400" />
          </span>
          All Commerce Nodes Live
        </div>
      </div>

      {/* Center Hero & Interactive Module Preview */}
      <div className="relative z-10 my-auto py-4 max-w-[590px]">
        <div>
          <h1 className="text-[32px] xl:text-[40px] font-bold tracking-[-0.03em] leading-[1.08] text-slate-950 dark:text-white">
            One intelligent hub for{" "}
            <span className="bg-gradient-to-r from-indigo-600 via-blue-600 to-sky-500 dark:from-emerald-300 dark:via-teal-300 dark:to-emerald-400 bg-clip-text text-transparent">
              every sale, stock &amp; payment.
            </span>
          </h1>
          <p className="mt-2.5 text-[14px] text-slate-600 dark:text-emerald-100/70 leading-relaxed max-w-lg">
            Unify multi-warehouse inventory, omnichannel sales, instant payment settlements, and storefront fulfillment inside one zero-trust workspace.
          </p>
        </div>

        {/* 4-Module Switcher */}
        <div
          onMouseEnter={onPauseCycle}
          className="mt-5 inline-flex flex-wrap items-center gap-1.5 rounded-2xl bg-white/80 dark:bg-[#081d17]/85 border border-slate-200/85 dark:border-emerald-300/[0.12] p-1.5 backdrop-blur-xl shadow-xs"
        >
          {COMMERCE_MODULES.map((mod) => {
            const active = mod.id === activeModuleId;
            const ModIcon = mod.icon;
            return (
              <button
                key={mod.id}
                type="button"
                onClick={() => onSelectModule(mod.id)}
                className={`relative flex items-center gap-2 rounded-xl px-3.5 py-2 text-xs font-semibold transition-colors ${
                  active
                    ? "text-indigo-700 dark:text-emerald-50"
                    : "text-slate-500 dark:text-emerald-200/60 hover:text-slate-900 dark:hover:text-emerald-100"
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="activeCommerceModule"
                    transition={SPRING_SNAPPY}
                    className="absolute inset-0 rounded-xl bg-indigo-50/95 dark:bg-[#006A4E]/50 border border-indigo-200/85 dark:border-emerald-400/35 shadow-xs"
                  />
                )}
                <ModIcon className="relative z-10 h-3.5 w-3.5" />
                <span className="relative z-10">{mod.label}</span>
              </button>
            );
          })}
        </div>

        {/* Live Module Preview Card */}
        <div
          onMouseEnter={onPauseCycle}
          className="mt-4 rounded-3xl bg-white/90 dark:bg-[#081b16]/90 border border-slate-200/85 dark:border-emerald-300/[0.13] backdrop-blur-2xl shadow-apple dark:shadow-apple-dark overflow-hidden"
        >
          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={activeModule.id}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.22, ease: EASE_CURVE }}
              className="p-5"
            >
              <div className="flex items-start justify-between gap-4">
                <div className="flex items-center gap-3">
                  <span
                    className={`h-10 w-10 rounded-2xl border flex items-center justify-center shrink-0 ${activeModule.accentWrap}`}
                  >
                    <ActiveIcon className="h-5 w-5" />
                  </span>
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-bold text-slate-900 dark:text-emerald-50">
                        {activeModule.label} Engine
                      </span>
                      <span className="text-[10.5px] font-medium text-slate-400 dark:text-emerald-200/55">
                        · {activeModule.tagline}
                      </span>
                    </div>
                    <p className="text-xs text-slate-500 dark:text-emerald-100/65 mt-0.5">
                      {activeModule.headline}
                    </p>
                  </div>
                </div>
              </div>

              <div className="mt-4 grid grid-cols-12 gap-4 items-end rounded-2xl bg-slate-50/90 dark:bg-emerald-300/[0.04] border border-slate-200/75 dark:border-emerald-300/[0.09] p-3.5">
                <div className="col-span-5">
                  <div className="text-[11px] font-medium text-slate-500 dark:text-emerald-200/60">
                    {activeModule.metricLabel}
                  </div>
                  <div className="text-[28px] font-bold tracking-tight tabular-nums text-slate-950 dark:text-white leading-none mt-1.5">
                    {activeModule.metricValue}
                  </div>
                  <div className="mt-2 inline-flex items-center gap-1 rounded-full bg-emerald-50 dark:bg-emerald-500/15 border border-emerald-200/75 dark:border-emerald-400/25 px-2 py-0.5 text-[10px] font-semibold text-emerald-700 dark:text-emerald-300">
                    <ArrowUpRight className="h-3 w-3" />
                    {activeModule.delta}
                  </div>
                </div>

                <div className="col-span-7 flex items-end justify-end gap-2 h-[72px] pt-2">
                  {activeModule.chartBars.map((val, idx) => (
                    <div
                      key={idx}
                      className="flex-1 max-w-[22px] h-full rounded-lg bg-slate-200/70 dark:bg-emerald-300/[0.07] flex items-end overflow-hidden"
                    >
                      <motion.div
                        initial={false}
                        animate={{ height: `${val}%` }}
                        transition={{ duration: 0.45, delay: idx * 0.03, ease: EASE_CURVE }}
                        className={`w-full rounded-t-md bg-gradient-to-t ${activeModule.barGradient}`}
                      />
                    </div>
                  ))}
                </div>
              </div>

              <div className="mt-4 grid grid-cols-3 gap-2.5">
                {activeModule.highlights.map((h) => (
                  <div
                    key={h.label}
                    className="rounded-xl bg-white dark:bg-emerald-300/[0.035] border border-slate-200/75 dark:border-emerald-300/[0.09] px-3 py-2.5"
                  >
                    <div className="text-[10.5px] text-slate-400 dark:text-emerald-200/55 truncate">
                      {h.label}
                    </div>
                    <div className="mt-1 flex items-center gap-1.5 text-xs font-bold text-slate-800 dark:text-emerald-50 truncate">
                      {h.status === "live" && (
                        <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 dark:bg-emerald-400 shrink-0" />
                      )}
                      <span className="truncate">{h.value}</span>
                    </div>
                  </div>
                ))}
              </div>
            </motion.div>
          </AnimatePresence>
        </div>
      </div>

      {/* Bottom Trust Strip */}
      <div className="relative z-10 flex items-center justify-between gap-4 text-[11.5px] text-slate-500 dark:text-emerald-200/55">
        <div className="flex items-center gap-4">
          <span className="inline-flex items-center gap-1.5 font-medium">
            <Boxes className="h-3.5 w-3.5 text-indigo-500 dark:text-emerald-300" />
            Multi-Warehouse Ready
          </span>
          <span className="inline-flex items-center gap-1.5 font-medium">
            <Wallet className="h-3.5 w-3.5 text-indigo-500 dark:text-emerald-300" />
            PCI-DSS Ready Ledger
          </span>
          <span className="inline-flex items-center gap-1.5 font-medium">
            <Layers className="h-3.5 w-3.5 text-indigo-500 dark:text-emerald-300" />
            Zero-Trust 2FA
          </span>
        </div>
        <span className="font-mono text-[10.5px] opacity-75">{timezone}</span>
      </div>
    </section>
  );
}
