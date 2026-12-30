"use client";

import React from "react";
import Link from "next/link";
import { Keyboard, LogOut, PanelLeftOpen, Settings } from "lucide-react";
import { UserAvatar } from "@/components/ui/UserAvatar";
import { useAccess } from "@/providers/AccessProvider";
import { useRealtime } from "@/providers/RealtimeProvider";
import type { UserProfile } from "@/types";
import type { FlyoutAnchorState } from "./types";

interface SidebarFooterProps {
  collapsed: boolean;
  user: UserProfile | null;
  onToggleCollapsed?: () => void;
  onOpenShortcuts: () => void;
  onLogout: () => void;
  onShowFlyout?: (state: FlyoutAnchorState) => void;
  onScheduleCloseFlyout?: () => void;
  onNavigate?: () => void;
}

export function SidebarFooter({
  collapsed,
  user,
  onToggleCollapsed,
  onOpenShortcuts,
  onLogout,
  onShowFlyout,
  onScheduleCloseFlyout,
  onNavigate,
}: SidebarFooterProps) {
  const { primaryRoleLabel } = useAccess();
  const { connected: wsConnected } = useRealtime();

  const emitTooltip =
    (label: string, description: string, shortcut?: string) =>
    (e: React.MouseEvent<HTMLElement> | React.FocusEvent<HTMLElement>) => {
      if (!collapsed || !onShowFlyout) return;
      onShowFlyout({
        rect: e.currentTarget.getBoundingClientRect(),
        kind: "tooltip",
        label,
        description,
        shortcut,
      });
    };

  if (collapsed) {
    return (
      <div className="shrink-0 px-2 py-2.5 border-t border-slate-200/75 dark:border-emerald-300/[0.08] bg-slate-50/60 dark:bg-[#040f0c]/85 flex flex-col items-center gap-1">
        {onToggleCollapsed && (
          <button
            type="button"
            onClick={onToggleCollapsed}
            onMouseEnter={emitTooltip("Expand Sidebar", "Restore full navigation rail", "Ctrl+B")}
            onMouseLeave={onScheduleCloseFlyout}
            onFocus={emitTooltip("Expand Sidebar", "Restore full navigation rail", "Ctrl+B")}
            onBlur={onScheduleCloseFlyout}
            aria-label="Expand sidebar"
            className="h-9 w-9 rounded-xl flex items-center justify-center text-slate-500 dark:text-emerald-200/60 hover:text-indigo-600 dark:hover:text-emerald-200 hover:bg-white dark:hover:bg-emerald-300/[0.08] transition active:scale-95"
          >
            <PanelLeftOpen className="h-[17px] w-[17px]" />
          </button>
        )}

        <button
          type="button"
          onClick={onOpenShortcuts}
          onMouseEnter={emitTooltip("Keyboard Shortcuts", "View all navigation hotkeys", "?")}
          onMouseLeave={onScheduleCloseFlyout}
          onFocus={emitTooltip("Keyboard Shortcuts", "View all navigation hotkeys", "?")}
          onBlur={onScheduleCloseFlyout}
          aria-label="Keyboard Shortcuts"
          className="h-9 w-9 rounded-xl flex items-center justify-center text-slate-500 dark:text-emerald-200/60 hover:text-indigo-600 dark:hover:text-emerald-200 hover:bg-white dark:hover:bg-emerald-300/[0.08] transition active:scale-95"
        >
          <Keyboard className="h-[17px] w-[17px]" />
        </button>

        <Link
          href="/settings"
          onMouseEnter={emitTooltip(
            user?.full_name || "Administrator",
            `${primaryRoleLabel} · Workspace settings`,
            "G P"
          )}
          onMouseLeave={onScheduleCloseFlyout}
          onFocus={emitTooltip(
            user?.full_name || "Administrator",
            `${primaryRoleLabel} · Workspace settings`,
            "G P"
          )}
          onBlur={onScheduleCloseFlyout}
          aria-label="Account & Workspace Settings"
          className="relative mt-0.5 p-0.5 rounded-full hover:ring-2 hover:ring-indigo-300/70 dark:hover:ring-emerald-400/35 transition"
        >
          <UserAvatar src={user?.avatar_url} name={user?.full_name} size="xs" shape="circle" />
          <span
            className={`absolute bottom-0 right-0 h-2 w-2 rounded-full ring-2 ring-white dark:ring-[#040f0c] ${
              wsConnected ? "bg-emerald-500 dark:bg-emerald-400" : "bg-amber-400"
            }`}
          />
        </Link>

        <button
          type="button"
          onClick={onLogout}
          onMouseEnter={emitTooltip(
            "Sign Out",
            user?.full_name ? `End ${user.full_name}'s session` : "End active session"
          )}
          onMouseLeave={onScheduleCloseFlyout}
          onFocus={emitTooltip(
            "Sign Out",
            user?.full_name ? `End ${user.full_name}'s session` : "End active session"
          )}
          onBlur={onScheduleCloseFlyout}
          aria-label="Sign Out"
          className="h-8 w-9 rounded-xl text-slate-400 dark:text-emerald-200/55 hover:text-rose-600 dark:hover:text-rose-300 hover:bg-rose-50 dark:hover:bg-rose-500/15 flex items-center justify-center transition active:scale-95"
        >
          <LogOut className="h-[15px] w-[15px]" />
        </button>
      </div>
    );
  }

  return (
    <div className="shrink-0 p-2.5 border-t border-slate-200/75 dark:border-emerald-300/[0.08] bg-slate-50/55 dark:bg-[#040f0c]/80">
      <div className="rounded-xl border border-slate-200/80 dark:border-emerald-300/[0.10] bg-white/95 dark:bg-[#071914]/90 px-2.5 py-2 shadow-xs ring-1 ring-inset ring-white/75 dark:ring-emerald-200/[0.03] flex items-center gap-2.5">
        <Link
          href="/settings"
          onClick={() => onNavigate?.()}
          className="relative shrink-0 group/av focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/40 rounded-full"
          title="Account & workspace settings"
        >
          <UserAvatar
            src={user?.avatar_url}
            name={user?.full_name}
            size="sm"
            shape="circle"
            className="ring-2 ring-slate-100 dark:ring-emerald-400/20 group-hover/av:ring-indigo-300 dark:group-hover/av:ring-emerald-400/45 transition"
          />
          <span
            title={wsConnected ? "Zero-Trust · WS Live" : "Zero-Trust Protected"}
            className={`absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 rounded-full ring-2 ring-white dark:ring-[#071914] ${
              wsConnected ? "bg-emerald-500 dark:bg-emerald-400" : "bg-amber-400"
            }`}
          />
        </Link>

        <div className="min-w-0 flex-1">
          <div className="text-[12px] font-semibold text-slate-900 dark:text-emerald-50 truncate leading-tight">
            {user?.full_name || "Administrator"}
          </div>
          <div className="flex items-center gap-1 text-[10px] text-slate-500 dark:text-emerald-200/55 truncate mt-0.5 leading-tight">
            <span className="truncate font-medium">{primaryRoleLabel}</span>
            <span className="opacity-45">·</span>
            <span
              className={
                wsConnected
                  ? "text-emerald-600 dark:text-emerald-300 font-semibold shrink-0"
                  : "text-amber-600 dark:text-amber-300 font-medium shrink-0"
              }
            >
              {wsConnected ? "Live" : "Syncing"}
            </span>
          </div>
        </div>

        <div className="flex items-center gap-0.5 shrink-0">
          <button
            type="button"
            onClick={() => {
              onOpenShortcuts();
              onNavigate?.();
            }}
            title="Keyboard shortcuts (?)"
            aria-label="Keyboard shortcuts"
            className="h-7 w-7 rounded-lg text-slate-400 dark:text-emerald-200/50 hover:text-indigo-600 dark:hover:text-emerald-200 hover:bg-slate-100 dark:hover:bg-emerald-300/[0.09] flex items-center justify-center transition active:scale-95"
          >
            <Keyboard className="h-3.5 w-3.5" />
          </button>

          <Link
            href="/settings"
            onClick={() => onNavigate?.()}
            title="Workspace settings (G P)"
            aria-label="Workspace settings"
            className="h-7 w-7 rounded-lg text-slate-400 dark:text-emerald-200/50 hover:text-indigo-600 dark:hover:text-emerald-200 hover:bg-slate-100 dark:hover:bg-emerald-300/[0.09] flex items-center justify-center transition active:scale-95"
          >
            <Settings className="h-3.5 w-3.5" />
          </Link>

          <button
            type="button"
            onClick={onLogout}
            title="Sign out"
            aria-label="Sign out"
            className="h-7 w-7 rounded-lg text-slate-400 dark:text-emerald-200/50 hover:text-rose-600 dark:hover:text-rose-300 hover:bg-rose-50 dark:hover:bg-rose-500/15 flex items-center justify-center transition active:scale-95"
          >
            <LogOut className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
}
