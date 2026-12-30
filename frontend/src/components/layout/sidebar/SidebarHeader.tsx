"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import {
  Building2,
  ChevronDown,
  ChevronRight,
  Hash,
  Layers,
  PanelLeftClose,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Users,
} from "lucide-react";
import { APPLE_POPOVER_VARIANTS } from "@/config/motion";
import { useAccess } from "@/providers/AccessProvider";
import { useRealtime } from "@/providers/RealtimeProvider";
import { useTheme } from "@/providers/ThemeProvider";
import type { UserProfile, WorkspaceStats } from "@/types";
import type { SidebarDisplayPrefs } from "./types";

interface SidebarHeaderProps {
  collapsed: boolean;
  user: UserProfile | null;
  stats: WorkspaceStats;
  displayPrefs: SidebarDisplayPrefs;
  onUpdateDisplayPrefs: (patch: Partial<SidebarDisplayPrefs>) => void;
  onToggleCollapsed: () => void;
  onNavigate?: () => void;
  mobileCloseButton?: React.ReactNode;
}

export function SidebarHeader({
  collapsed,
  user,
  stats,
  displayPrefs,
  onUpdateDisplayPrefs,
  onToggleCollapsed,
  onNavigate,
  mobileCloseButton,
}: SidebarHeaderProps) {
  const router = useRouter();
  const { primaryRoleLabel, canAccessModule, allowedModules, allowedScreens } = useAccess();
  const { connected: wsConnected, onlineUsers } = useRealtime();
  const { density, setDensity } = useTheme();
  const [workspaceOpen, setWorkspaceOpen] = useState(false);
  const workspaceRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onDown = (e: MouseEvent) => {
      if (workspaceRef.current && !workspaceRef.current.contains(e.target as Node)) {
        setWorkspaceOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setWorkspaceOpen(false);
    };
    document.addEventListener("mousedown", onDown);
    window.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      window.removeEventListener("keydown", onKey);
    };
  }, []);

  return (
    <div
      ref={workspaceRef}
      className={`relative h-[64px] shrink-0 flex items-center border-b border-slate-200/80 dark:border-emerald-300/[0.09] transition-[padding] duration-200 ${
        collapsed ? "justify-center px-2" : "justify-between px-3"
      }`}
    >
      <button
        type="button"
        onClick={() =>
          collapsed ? router.push("/dashboard") : setWorkspaceOpen((prev) => !prev)
        }
        aria-expanded={!collapsed ? workspaceOpen : undefined}
        aria-label={collapsed ? "Go to Command Overview" : "Workspace & navigation controls"}
        className={`group flex items-center gap-2.5 min-w-0 rounded-xl transition-all duration-200 active:scale-[0.985] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/40 dark:focus-visible:ring-emerald-400/40 ${
          collapsed
            ? "p-1"
            : "flex-1 px-1.5 py-1.5 hover:bg-slate-100/80 dark:hover:bg-emerald-300/[0.055] text-left"
        }`}
      >
        <div className="relative shrink-0">
          <div className="pointer-events-none absolute -inset-0.5 rounded-xl bg-indigo-500/20 dark:bg-emerald-500/30 blur-sm opacity-75 group-hover:opacity-100 transition-opacity" />
          <div className="relative h-8 w-8 rounded-xl bg-gradient-to-br from-indigo-600 via-indigo-500 to-sky-500 dark:from-[#006A4E] dark:via-emerald-600 dark:to-teal-500 flex items-center justify-center shadow-sm ring-1 ring-white/25">
            <Sparkles className="h-[15px] w-[15px] text-white" />
          </div>
          <span
            title={wsConnected ? "Enterprise OS Live" : "Reconnecting..."}
            className={`absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 rounded-full ring-2 ring-white dark:ring-[#061511] ${
              wsConnected ? "bg-emerald-500 dark:bg-emerald-400" : "bg-amber-400"
            }`}
          />
        </div>

        {!collapsed && (
          <>
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5">
                <span className="text-[13.5px] font-bold tracking-tight text-slate-900 dark:text-emerald-50 truncate leading-none">
                  {stats.companyName}
                </span>
                <span className="rounded bg-indigo-500/10 dark:bg-emerald-400/15 border border-indigo-500/20 dark:border-emerald-400/25 px-1 py-0.5 text-[8.5px] font-bold uppercase tracking-wider text-indigo-700 dark:text-emerald-200 leading-none shrink-0">
                  OS
                </span>
              </div>
              <div className="flex items-center gap-1 text-[10.5px] text-slate-500 dark:text-emerald-200/55 truncate mt-1 leading-none">
                <span className="font-mono text-[10px] opacity-80">
                  #{user?.company_no ?? 1}
                </span>
                <span className="opacity-45">·</span>
                <span className="truncate">{primaryRoleLabel}</span>
              </div>
            </div>
            <ChevronDown
              className={`h-3.5 w-3.5 text-slate-400 dark:text-emerald-200/45 transition-transform duration-200 shrink-0 ${
                workspaceOpen ? "rotate-180 text-indigo-600 dark:text-emerald-300" : ""
              }`}
            />
          </>
        )}
      </button>

      {!collapsed && mobileCloseButton ? (
        mobileCloseButton
      ) : !collapsed ? (
        <button
          type="button"
          onClick={onToggleCollapsed}
          title="Collapse sidebar (Ctrl+B)"
          aria-label="Collapse sidebar"
          className="ml-1 h-7 w-7 rounded-lg text-slate-400 dark:text-emerald-200/50 hover:text-slate-700 dark:hover:text-emerald-100 hover:bg-slate-100/90 dark:hover:bg-emerald-300/[0.08] flex items-center justify-center transition active:scale-95 shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/40 dark:focus-visible:ring-emerald-400/40"
        >
          <PanelLeftClose className="h-4 w-4" />
        </button>
      ) : null}

      <AnimatePresence>
        {workspaceOpen && !collapsed && (
          <motion.div
            variants={APPLE_POPOVER_VARIANTS}
            initial="hidden"
            animate="visible"
            exit="exit"
            className="absolute left-2.5 right-2.5 top-[60px] z-50 rounded-2xl glass-elevated p-3 space-y-2.5 origin-top will-change-transform"
          >
            <div className="top-sheen" />

            {/* Live Status Header */}
            <div className="flex items-center justify-between text-[10px]">
              <span className="font-bold text-slate-400 dark:text-emerald-200/50 uppercase tracking-[0.10em]">
                Tenant Context
              </span>
              <span
                className={`inline-flex items-center gap-1.5 font-semibold text-[10.5px] ${
                  wsConnected
                    ? "text-emerald-600 dark:text-emerald-300"
                    : "text-amber-600 dark:text-amber-300"
                }`}
              >
                <span className="relative flex h-1.5 w-1.5">
                  {wsConnected && (
                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
                  )}
                  <span
                    className={`relative inline-flex rounded-full h-1.5 w-1.5 ${
                      wsConnected ? "bg-emerald-500 dark:bg-emerald-400" : "bg-amber-400"
                    }`}
                  />
                </span>
                {wsConnected ? `${onlineUsers} online` : "Reconnecting"}
              </span>
            </div>

            {/* Tenant & RBAC Scope Summary Card */}
            <div className="rounded-xl surface-subtle overflow-hidden">
              <div className="p-2.5 flex items-center gap-2.5">
                <div className="h-8 w-8 rounded-lg bg-indigo-50 dark:bg-emerald-500/15 border border-indigo-200/75 dark:border-emerald-400/25 flex items-center justify-center shrink-0">
                  <Building2 className="h-4 w-4 text-indigo-600 dark:text-emerald-300" />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="text-xs font-bold text-slate-900 dark:text-emerald-50 truncate">
                    {stats.companyName}
                  </div>
                  <div className="flex items-center gap-1.5 text-[10.5px] font-mono text-slate-500 dark:text-emerald-200/60 mt-0.5">
                    <span>ID #{user?.company_no ?? 1}</span>
                    <span>·</span>
                    <span className="inline-flex items-center gap-1">
                      <Users className="h-2.5 w-2.5" />
                      {stats.activeUsers}
                    </span>
                  </div>
                </div>
              </div>
              <div className="grid grid-cols-2 divide-x divide-slate-200/70 dark:divide-emerald-300/[0.08] border-t border-slate-200/70 dark:border-emerald-300/[0.08] bg-white/60 dark:bg-emerald-300/[0.02] text-center">
                <div className="py-1.5 px-2">
                  <div className="text-[11.5px] font-bold tabular-nums text-slate-800 dark:text-emerald-100 leading-none">
                    {allowedModules.length}
                  </div>
                  <div className="text-[9.5px] text-slate-400 dark:text-emerald-200/50 mt-0.5">
                    Modules
                  </div>
                </div>
                <div className="py-1.5 px-2">
                  <div className="text-[11.5px] font-bold tabular-nums text-slate-800 dark:text-emerald-100 leading-none">
                    {allowedScreens.length}
                  </div>
                  <div className="text-[9.5px] text-slate-400 dark:text-emerald-200/50 mt-0.5">
                    Permitted Screens
                  </div>
                </div>
              </div>
            </div>

            {/* Inline Navigation Preferences */}
            <div className="space-y-1.5 pt-0.5">
              <div className="text-[9.5px] font-bold uppercase tracking-[0.10em] text-slate-400 dark:text-emerald-200/50 px-0.5">
                Navigation Preferences
              </div>

              <button
                type="button"
                role="switch"
                aria-checked={displayPrefs.showTCodes}
                onClick={() =>
                  onUpdateDisplayPrefs({ showTCodes: !displayPrefs.showTCodes })
                }
                className="w-full flex items-center justify-between gap-2 rounded-lg px-2 py-1.5 text-[11.5px] font-medium text-slate-700 dark:text-emerald-100/90 hover:bg-slate-100/80 dark:hover:bg-emerald-300/[0.07] transition"
              >
                <span className="flex items-center gap-2">
                  <Hash className="h-3.5 w-3.5 text-slate-400 dark:text-emerald-300/70" />
                  Show T-Code Badges
                </span>
                <span
                  className={`h-4 w-7 rounded-full p-0.5 transition-colors flex items-center ${
                    displayPrefs.showTCodes
                      ? "bg-indigo-600 dark:bg-emerald-500 justify-end"
                      : "bg-slate-300 dark:bg-emerald-300/20 justify-start"
                  }`}
                >
                  <span className="h-3 w-3 rounded-full bg-white shadow-xs" />
                </span>
              </button>

              <button
                type="button"
                role="switch"
                aria-checked={displayPrefs.accordionMode}
                onClick={() =>
                  onUpdateDisplayPrefs({ accordionMode: !displayPrefs.accordionMode })
                }
                className="w-full flex items-center justify-between gap-2 rounded-lg px-2 py-1.5 text-[11.5px] font-medium text-slate-700 dark:text-emerald-100/90 hover:bg-slate-100/80 dark:hover:bg-emerald-300/[0.07] transition"
              >
                <span className="flex items-center gap-2">
                  <Layers className="h-3.5 w-3.5 text-slate-400 dark:text-emerald-300/70" />
                  Auto-Focus Single Module
                </span>
                <span
                  className={`h-4 w-7 rounded-full p-0.5 transition-colors flex items-center ${
                    displayPrefs.accordionMode
                      ? "bg-indigo-600 dark:bg-emerald-500 justify-end"
                      : "bg-slate-300 dark:bg-emerald-300/20 justify-start"
                  }`}
                >
                  <span className="h-3 w-3 rounded-full bg-white shadow-xs" />
                </span>
              </button>

              <div className="flex items-center justify-between gap-2 px-2 py-1">
                <span className="text-[11px] font-medium text-slate-500 dark:text-emerald-200/65">
                  UI Density
                </span>
                <div className="inline-flex rounded-lg bg-slate-100 dark:bg-emerald-300/[0.07] p-0.5 border border-slate-200/70 dark:border-emerald-300/[0.10]">
                  {(["comfortable", "compact"] as const).map((mode) => (
                    <button
                      key={mode}
                      type="button"
                      onClick={() => setDensity(mode)}
                      className={`rounded-md px-2 py-0.5 text-[10px] font-semibold capitalize transition ${
                        density === mode
                          ? "bg-white dark:bg-[#0e2d24] text-indigo-700 dark:text-emerald-100 shadow-xs"
                          : "text-slate-500 dark:text-emerald-200/55 hover:text-slate-800 dark:hover:text-emerald-100"
                      }`}
                    >
                      {mode === "comfortable" ? "Comfort" : "Compact"}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Governance Links */}
            <div className="space-y-0.5 pt-1.5 border-t border-slate-200/70 dark:border-emerald-300/[0.09]">
              {canAccessModule("user-access-control") && (
                <Link
                  href="/user-access-control"
                  onClick={() => {
                    setWorkspaceOpen(false);
                    onNavigate?.();
                  }}
                  className="flex items-center justify-between rounded-xl px-2 py-1.5 text-[11.5px] font-medium text-slate-700 dark:text-emerald-100 hover:bg-slate-100 dark:hover:bg-emerald-300/[0.08] transition"
                >
                  <span className="flex items-center gap-2">
                    <ShieldCheck className="h-3.5 w-3.5 text-indigo-500 dark:text-emerald-300" />
                    Security &amp; IAM Control
                  </span>
                  <ChevronRight className="h-3.5 w-3.5 text-slate-400" />
                </Link>
              )}
              <Link
                href="/settings"
                onClick={() => {
                  setWorkspaceOpen(false);
                  onNavigate?.();
                }}
                className="flex items-center justify-between rounded-xl px-2 py-1.5 text-[11.5px] font-medium text-slate-700 dark:text-emerald-100 hover:bg-slate-100 dark:hover:bg-emerald-300/[0.08] transition"
              >
                <span className="flex items-center gap-2">
                  <SlidersHorizontal className="h-3.5 w-3.5 text-indigo-500 dark:text-emerald-300" />
                  Workspace Preferences
                </span>
                <ChevronRight className="h-3.5 w-3.5 text-slate-400" />
              </Link>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
