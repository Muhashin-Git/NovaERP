"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import {
  Building2,
  ChevronDown,
  ChevronRight,
  Keyboard,
  LogOut,
  PanelLeft,
  PanelLeftOpen,
  Search,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  X,
} from "lucide-react";
import { isActivePath, NAV_ITEMS, NAV_SECTIONS } from "@/config/navigation";
import { EASE_CURVE, SPRING_NAV_PILL } from "@/config/motion";
import type { UserProfile, WorkspaceStats } from "@/types";

interface SidebarProps {
  pathname: string;
  collapsed: boolean;
  mobileOpen: boolean;
  user: UserProfile | null;
  stats: WorkspaceStats;
  onToggleCollapsed: () => void;
  onCloseMobile: () => void;
  onOpenSearch: () => void;
  onOpenShortcuts: () => void;
  onLogout: () => void;
}

function SidebarNavList({
  pathname,
  collapsed,
  badges,
  layoutId,
  onNavigate,
}: {
  pathname: string;
  collapsed: boolean;
  badges: { devices: number; events: number };
  layoutId: string;
  onNavigate?: () => void;
}) {
  return (
    <div className="space-y-5">
      {NAV_SECTIONS.map((section) => {
        const items = NAV_ITEMS.filter((item) => item.section === section);
        return (
          <div key={section}>
            {!collapsed ? (
              <div className="px-3 mb-1.5 text-[10px] font-semibold uppercase tracking-[0.1em] text-slate-400 dark:text-emerald-200/45">
                {section}
              </div>
            ) : (
              <div className="mx-auto mb-2 h-px w-6 bg-slate-200/80 dark:bg-emerald-300/[0.10]" />
            )}

            <nav className="space-y-1">
              {items.map((item) => {
                const active = isActivePath(pathname, item.href);
                const Icon = item.icon;
                const badgeCount =
                  item.badgeKey === "devices"
                    ? badges.devices
                    : item.badgeKey === "events"
                    ? badges.events
                    : 0;

                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={onNavigate}
                    className={`group relative flex items-center rounded-xl text-[13px] font-medium transition-all ${
                      collapsed ? "justify-center h-10 w-10 mx-auto" : "gap-3 px-3 h-10"
                    } ${
                      active
                        ? "text-indigo-700 dark:text-emerald-50"
                        : "text-slate-600 dark:text-emerald-100/65 hover:text-slate-900 dark:hover:text-emerald-50 hover:bg-slate-100/80 dark:hover:bg-emerald-300/[0.06]"
                    }`}
                  >
                    {active && (
                      <motion.span
                        layoutId={layoutId}
                        transition={SPRING_NAV_PILL}
                        className="absolute inset-0 rounded-xl bg-gradient-to-r from-indigo-500/[0.11] via-indigo-500/[0.06] to-sky-500/[0.05] dark:from-[#006A4E]/45 dark:via-emerald-500/20 dark:to-teal-500/15 border border-indigo-200/85 dark:border-emerald-400/30 shadow-xs"
                      />
                    )}
                    {active && !collapsed && (
                      <span className="relative z-10 h-4 w-[3px] -ml-1 rounded-full bg-gradient-to-b from-indigo-600 to-sky-500 dark:from-emerald-300 dark:to-teal-300" />
                    )}
                    <Icon
                      className={`relative z-10 h-4 w-4 shrink-0 transition-colors ${
                        active
                          ? "text-indigo-600 dark:text-emerald-300"
                          : "text-slate-400 dark:text-emerald-200/50 group-hover:text-slate-700 dark:group-hover:text-emerald-100"
                      }`}
                    />
                    {!collapsed && (
                      <>
                        <span className="relative z-10 flex-1 truncate">{item.label}</span>
                        {badgeCount > 0 && (
                          <span
                            className={`relative z-10 rounded-full px-1.5 py-0.5 text-[10px] font-semibold tabular-nums ${
                              active
                                ? "bg-indigo-600/15 dark:bg-emerald-400/20 text-indigo-700 dark:text-emerald-200"
                                : "bg-slate-100 dark:bg-emerald-300/[0.08] text-slate-500 dark:text-emerald-200/65"
                            }`}
                          >
                            {badgeCount}
                          </span>
                        )}
                      </>
                    )}
                    {collapsed && (
                      <span className="pointer-events-none absolute left-full ml-3 z-50 whitespace-nowrap rounded-xl bg-slate-900 dark:bg-emerald-50 px-2.5 py-1.5 text-xs font-medium text-white dark:text-[#04120e] opacity-0 -translate-x-1 group-hover:opacity-100 group-hover:translate-x-0 transition-all shadow-xl flex items-center gap-2">
                        <span>{item.label}</span>
                        <span className="text-[10px] font-mono opacity-60">{item.shortcut}</span>
                      </span>
                    )}
                  </Link>
                );
              })}
            </nav>
          </div>
        );
      })}
    </div>
  );
}

export default function Sidebar({
  pathname,
  collapsed,
  mobileOpen,
  user,
  stats,
  onToggleCollapsed,
  onCloseMobile,
  onOpenSearch,
  onOpenShortcuts,
  onLogout,
}: SidebarProps) {
  const router = useRouter();
  const [workspaceOpen, setWorkspaceOpen] = useState(false);
  const workspaceRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onDown = (e: MouseEvent) => {
      if (workspaceRef.current && !workspaceRef.current.contains(e.target as Node)) {
        setWorkspaceOpen(false);
      }
    };
    document.addEventListener("mousedown", onDown);
    return () => document.removeEventListener("mousedown", onDown);
  }, []);

  return (
    <>
      {/* Desktop Collapsible Rail */}
      <motion.aside
        animate={{ width: collapsed ? 76 : 264 }}
        transition={{ duration: 0.22, ease: EASE_CURVE }}
        className="hidden lg:flex flex-col shrink-0 sticky top-0 h-screen bg-white/95 dark:bg-[#05110e]/95 backdrop-blur-2xl border-r border-slate-200/80 dark:border-emerald-300/[0.09] z-30"
      >
        {/* Brand & Tenant Switcher */}
        <div
          ref={workspaceRef}
          className={`relative h-[64px] flex items-center border-b border-slate-200/75 dark:border-emerald-300/[0.08] ${
            collapsed ? "justify-center px-2" : "justify-between px-3.5"
          }`}
        >
          <button
            type="button"
            onClick={() => (collapsed ? router.push("/dashboard") : setWorkspaceOpen((p) => !p))}
            className={`flex items-center gap-2.5 min-w-0 rounded-xl transition-colors ${
              collapsed
                ? "p-1"
                : "flex-1 px-2 py-1.5 hover:bg-slate-100/80 dark:hover:bg-emerald-300/[0.06] text-left"
            }`}
          >
            <div className="relative shrink-0">
              <div className="pointer-events-none absolute -inset-0.5 rounded-xl bg-indigo-500/25 dark:bg-emerald-500/35 blur-sm" />
              <div className="relative h-8 w-8 rounded-xl bg-gradient-to-br from-indigo-600 via-indigo-500 to-sky-500 dark:from-[#006A4E] dark:via-emerald-600 dark:to-teal-500 flex items-center justify-center shadow-sm ring-1 ring-white/25">
                <Sparkles className="h-4 w-4 text-white" />
              </div>
            </div>

            {!collapsed && (
              <>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5">
                    <span className="text-[14.5px] font-bold tracking-tight text-slate-900 dark:text-emerald-50 truncate">
                      {stats.companyName}
                    </span>
                    <span className="rounded-md bg-indigo-50 dark:bg-emerald-500/15 border border-indigo-200/70 dark:border-emerald-400/30 px-1.5 py-0.5 text-[9.5px] font-bold uppercase tracking-wider text-indigo-700 dark:text-emerald-200 shrink-0">
                      OS
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5 text-[10.5px] text-slate-500 dark:text-emerald-200/60 truncate">
                    <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 dark:bg-emerald-400 shrink-0" />
                    <span className="truncate">Tenant #{user?.company_no ?? 1} · Commerce</span>
                  </div>
                </div>
                <ChevronDown
                  className={`h-3.5 w-3.5 text-slate-400 dark:text-emerald-200/50 transition-transform shrink-0 ${
                    workspaceOpen ? "rotate-180" : ""
                  }`}
                />
              </>
            )}
          </button>

          {!collapsed && (
            <button
              type="button"
              onClick={onToggleCollapsed}
              title="Collapse sidebar (Ctrl+B)"
              aria-label="Collapse sidebar"
              className="ml-1 p-1.5 rounded-lg text-slate-400 dark:text-emerald-200/55 hover:text-slate-700 dark:hover:text-emerald-100 hover:bg-slate-100 dark:hover:bg-emerald-300/[0.08] transition shrink-0"
            >
              <PanelLeft className="h-4 w-4" />
            </button>
          )}

          <AnimatePresence>
            {workspaceOpen && !collapsed && (
              <motion.div
                initial={{ opacity: 0, y: 6, scale: 0.97 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: 4, scale: 0.97 }}
                transition={{ duration: 0.15, ease: EASE_CURVE }}
                className="absolute left-3 right-3 top-[60px] z-50 rounded-2xl glass-elevated p-3 space-y-2.5"
              >
                <div className="flex items-center justify-between text-[11px]">
                  <span className="font-semibold text-slate-500 dark:text-emerald-200/60 uppercase tracking-wider text-[10px]">
                    Active Tenant
                  </span>
                  <span className="inline-flex items-center gap-1 text-emerald-600 dark:text-emerald-300 font-semibold">
                    <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 dark:bg-emerald-400" />
                    Connected
                  </span>
                </div>
                <div className="rounded-xl surface-subtle p-2.5 flex items-center gap-2.5">
                  <div className="h-8 w-8 rounded-lg bg-indigo-50 dark:bg-emerald-500/15 border border-indigo-200/70 dark:border-emerald-400/25 flex items-center justify-center shrink-0">
                    <Building2 className="h-4 w-4 text-indigo-600 dark:text-emerald-300" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-slate-900 dark:text-emerald-50 truncate">
                      {stats.companyName}
                    </div>
                    <div className="text-[10.5px] font-mono text-slate-500 dark:text-emerald-200/60">
                      ID #{user?.company_no ?? 1} · {stats.activeUsers} active user
                      {stats.activeUsers === 1 ? "" : "s"}
                    </div>
                  </div>
                </div>
                <Link
                  href="/settings"
                  onClick={() => setWorkspaceOpen(false)}
                  className="flex items-center justify-between rounded-xl px-2.5 py-2 text-xs font-medium text-slate-700 dark:text-emerald-100 hover:bg-slate-100 dark:hover:bg-emerald-300/[0.08] transition"
                >
                  <span className="flex items-center gap-2">
                    <SlidersHorizontal className="h-3.5 w-3.5 text-indigo-500 dark:text-emerald-300" />
                    Workspace preferences
                  </span>
                  <ChevronRight className="h-3.5 w-3.5 text-slate-400" />
                </Link>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* Embedded Quick Search Trigger */}
        <div className={`pt-3.5 ${collapsed ? "px-2" : "px-3"}`}>
          {collapsed ? (
            <button
              type="button"
              onClick={onOpenSearch}
              title="Command Palette (Ctrl+K)"
              aria-label="Open Command Palette"
              className="mx-auto h-10 w-10 rounded-xl border border-slate-200/80 dark:border-emerald-300/[0.12] bg-slate-50/80 dark:bg-emerald-300/[0.05] hover:border-indigo-300 dark:hover:border-emerald-400/35 text-slate-500 dark:text-emerald-200/70 hover:text-indigo-600 dark:hover:text-emerald-300 flex items-center justify-center transition"
            >
              <Search className="h-4 w-4" />
            </button>
          ) : (
            <button
              type="button"
              onClick={onOpenSearch}
              className="w-full flex items-center gap-2.5 rounded-xl border border-slate-200/85 dark:border-emerald-300/[0.12] bg-slate-50/80 dark:bg-emerald-300/[0.045] hover:bg-white dark:hover:bg-emerald-300/[0.09] hover:border-indigo-300/80 dark:hover:border-emerald-400/35 px-3 py-2 text-xs text-slate-500 dark:text-emerald-200/60 transition-all shadow-xs"
            >
              <Search className="h-3.5 w-3.5 text-slate-400 dark:text-emerald-300/70 shrink-0" />
              <span className="flex-1 text-left truncate">Quick jump...</span>
              <kbd className="kbd-chip">⌘K</kbd>
            </button>
          )}
        </div>

        {/* Navigation Links */}
        <div className={`flex-1 py-4 ${collapsed ? "px-2 overflow-visible" : "px-3 overflow-y-auto"}`}>
          <SidebarNavList
            pathname={pathname}
            collapsed={collapsed}
            badges={{ devices: stats.devices, events: stats.events }}
            layoutId="desktopActiveNav"
          />

          {collapsed && (
            <div className="mt-4 pt-3 border-t border-slate-200/70 dark:border-emerald-300/[0.08] flex flex-col items-center gap-1.5">
              <button
                type="button"
                onClick={onToggleCollapsed}
                title="Expand sidebar (Ctrl+B)"
                aria-label="Expand sidebar"
                className="h-9 w-9 rounded-xl flex items-center justify-center text-slate-400 dark:text-emerald-200/60 hover:text-slate-800 dark:hover:text-emerald-100 hover:bg-slate-100 dark:hover:bg-emerald-300/[0.08] transition"
              >
                <PanelLeftOpen className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={onOpenShortcuts}
                title="Keyboard Shortcuts (?)"
                aria-label="Keyboard shortcuts"
                className="h-9 w-9 rounded-xl flex items-center justify-center text-slate-400 dark:text-emerald-200/60 hover:text-slate-800 dark:hover:text-emerald-100 hover:bg-slate-100 dark:hover:bg-emerald-300/[0.08] transition"
              >
                <Keyboard className="h-4 w-4" />
              </button>
            </div>
          )}
        </div>

        {/* Security Shield Footer */}
        <div className="p-3 border-t border-slate-200/75 dark:border-emerald-300/[0.08] space-y-2">
          {collapsed ? (
            <Link
              href="/security"
              title="Zero-Trust Protection Active"
              className="mx-auto h-10 w-10 rounded-xl bg-gradient-to-br from-emerald-50 to-teal-50 dark:from-[#006A4E]/35 dark:to-emerald-500/15 border border-emerald-200/70 dark:border-emerald-400/25 flex items-center justify-center text-emerald-600 dark:text-emerald-300 hover:scale-105 transition"
            >
              <ShieldCheck className="h-4 w-4" />
            </Link>
          ) : (
            <>
              <Link
                href="/security"
                className="group block rounded-xl bg-gradient-to-br from-slate-50/95 via-white to-emerald-50/45 dark:from-emerald-300/[0.05] dark:via-emerald-300/[0.02] dark:to-[#006A4E]/20 border border-slate-200/80 dark:border-emerald-300/[0.12] hover:border-emerald-300/80 dark:hover:border-emerald-400/35 px-3 py-2.5 transition-all shadow-xs"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="h-7 w-7 rounded-lg bg-emerald-50 dark:bg-emerald-500/15 border border-emerald-200/75 dark:border-emerald-400/25 flex items-center justify-center shrink-0">
                      <ShieldCheck className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-300" />
                    </span>
                    <div className="min-w-0">
                      <div className="text-[11.5px] font-semibold text-slate-800 dark:text-emerald-50 truncate">
                        Zero-Trust Active
                      </div>
                      <div className="text-[10px] text-slate-500 dark:text-emerald-200/60 truncate">
                        {stats.devices} trusted · SHA-256 OTP
                      </div>
                    </div>
                  </div>
                  <span className="relative flex h-2 w-2 shrink-0">
                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-70" />
                    <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500 dark:bg-emerald-400" />
                  </span>
                </div>
              </Link>

              <button
                type="button"
                onClick={onOpenShortcuts}
                className="w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg text-[11px] font-medium text-slate-500 dark:text-emerald-200/55 hover:text-slate-800 dark:hover:text-emerald-100 hover:bg-slate-100/80 dark:hover:bg-emerald-300/[0.06] transition"
              >
                <span className="inline-flex items-center gap-2">
                  <Keyboard className="h-3.5 w-3.5" />
                  Keyboard shortcuts
                </span>
                <kbd className="kbd-chip">?</kbd>
              </button>
            </>
          )}
        </div>
      </motion.aside>

      {/* Mobile Slide-Over Drawer */}
      <AnimatePresence>
        {mobileOpen && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={onCloseMobile}
              className="fixed inset-0 z-40 bg-slate-950/50 dark:bg-[#010906]/75 backdrop-blur-sm lg:hidden"
            />
            <motion.aside
              initial={{ x: -290 }}
              animate={{ x: 0 }}
              exit={{ x: -290 }}
              transition={{ duration: 0.22, ease: EASE_CURVE }}
              className="fixed inset-y-0 left-0 z-50 w-[276px] bg-white/95 dark:bg-[#05110e]/95 backdrop-blur-2xl border-r border-slate-200/80 dark:border-emerald-300/[0.12] shadow-2xl flex flex-col lg:hidden"
            >
              <div className="h-[64px] px-4 flex items-center justify-between border-b border-slate-200/75 dark:border-emerald-300/[0.08]">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="h-8 w-8 rounded-xl bg-gradient-to-br from-indigo-600 to-sky-500 dark:from-[#006A4E] dark:to-emerald-500 flex items-center justify-center shadow-sm shrink-0">
                    <Sparkles className="h-4 w-4 text-white" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-[14.5px] font-bold truncate">{stats.companyName}</div>
                    <div className="text-[10.5px] text-slate-500 dark:text-emerald-200/60">
                      Tenant #{user?.company_no ?? 1} · Commerce OS
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={onCloseMobile}
                  aria-label="Close navigation menu"
                  className="p-1.5 rounded-lg text-slate-400 dark:text-emerald-200/65 hover:text-slate-700 dark:hover:text-emerald-100 hover:bg-slate-100 dark:hover:bg-emerald-300/[0.08]"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="p-3.5 flex-1 overflow-y-auto">
                <SidebarNavList
                  pathname={pathname}
                  collapsed={false}
                  badges={{ devices: stats.devices, events: stats.events }}
                  layoutId="mobileActiveNav"
                  onNavigate={onCloseMobile}
                />
              </div>

              <div className="p-3 border-t border-slate-200/75 dark:border-emerald-300/[0.08]">
                <button
                  type="button"
                  onClick={onLogout}
                  className="w-full flex items-center justify-center gap-2 rounded-xl border border-rose-200/80 dark:border-rose-400/25 bg-rose-50/80 dark:bg-rose-500/10 py-2.5 text-xs font-semibold text-rose-600 dark:text-rose-300 hover:bg-rose-100 dark:hover:bg-rose-500/20 transition"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  Sign out
                </button>
              </div>
            </motion.aside>
          </>
        )}
      </AnimatePresence>
    </>
  );
}
