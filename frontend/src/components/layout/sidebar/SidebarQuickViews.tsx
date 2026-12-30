"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  ArrowDown,
  ArrowUp,
  ChevronRight,
  Clock,
  GripVertical,
  Plus,
  Star,
  Trash2,
} from "lucide-react";
import { formatRelativeTime } from "@/lib/format";
import { useAccess } from "@/providers/AccessProvider";
import type { PinnedNavEntry, RecentNavEntry } from "./types";

const SUGGESTED_PINS = [
  { href: "/dashboard", label: "Command Overview", moduleLabel: "Operations" },
  {
    href: "/sales/forms/transaction/point-of-sales",
    label: "Point Of Sales",
    code: "SL-TRN-01",
    moduleLabel: "Sales",
  },
  {
    href: "/procurement/forms/transaction/purchase-order",
    label: "Purchase Order",
    code: "PR-TRN-04",
    moduleLabel: "Procurement",
  },
  {
    href: "/material-management/forms/transaction/stock-summary",
    label: "Stock Summary",
    code: "MM-TRN-12",
    moduleLabel: "Materials",
  },
  {
    href: "/user-access-control/forms/transaction/users",
    label: "Users & Accounts",
    code: "UAC-01",
    moduleLabel: "Security",
  },
];

interface PinnedViewProps {
  items: PinnedNavEntry[];
  activePath: string;
  onSelectHref: (href: string) => void;
  onTogglePin: (entry: { href: string; label: string; code?: string; moduleLabel?: string }) => void;
  onReorderPin: (fromHref: string, toHref: string) => void;
  onMovePinByDelta: (href: string, delta: -1 | 1) => void;
  onNavigate?: () => void;
}

export function SidebarPinnedView({
  items,
  activePath,
  onSelectHref,
  onTogglePin,
  onReorderPin,
  onMovePinByDelta,
  onNavigate,
}: PinnedViewProps) {
  const { canAccessPath, getDynamicLabel } = useAccess();
  const [draggingHref, setDraggingHref] = useState<string | null>(null);
  const [dragOverHref, setDragOverHref] = useState<string | null>(null);

  if (items.length === 0) {
    const allowedSuggestions = SUGGESTED_PINS.filter((s) => canAccessPath(s.href));

    return (
      <div className="px-1.5 py-4 space-y-4">
        <div className="rounded-xl border border-dashed border-slate-200/90 dark:border-emerald-300/[0.13] bg-slate-50/70 dark:bg-emerald-300/[0.02] p-4 text-center space-y-2">
          <div className="mx-auto h-9 w-9 rounded-xl bg-amber-50 dark:bg-amber-500/15 border border-amber-200/80 dark:border-amber-400/25 flex items-center justify-center text-amber-500 dark:text-amber-300">
            <Star className="h-4 w-4" />
          </div>
          <div className="text-xs font-semibold text-slate-800 dark:text-emerald-50">
            No pinned shortcuts yet
          </div>
          <p className="text-[11px] leading-relaxed text-slate-500 dark:text-emerald-200/55">
            Star any module or screen in the menu to build your personal quick-launch bar.
          </p>
        </div>

        {allowedSuggestions.length > 0 && (
          <div className="space-y-1.5">
            <div className="px-1 text-[10px] font-bold uppercase tracking-[0.10em] text-slate-400 dark:text-emerald-200/50">
              Recommended Shortcuts
            </div>
            <div className="space-y-1">
              {allowedSuggestions.map((s) => {
                const label = getDynamicLabel(s.href, s.label);
                return (
                  <button
                    key={s.href}
                    type="button"
                    onClick={() =>
                      onTogglePin({
                        href: s.href,
                        label,
                        code: s.code,
                        moduleLabel: s.moduleLabel,
                      })
                    }
                    className="w-full flex items-center justify-between gap-2 rounded-xl border border-slate-200/80 dark:border-emerald-300/[0.09] bg-white/85 dark:bg-emerald-300/[0.03] hover:border-indigo-300/80 dark:hover:border-emerald-400/35 hover:bg-indigo-50/40 dark:hover:bg-emerald-500/[0.08] px-2.5 py-2 text-left transition"
                  >
                    <div className="min-w-0">
                      <div className="text-[11.5px] font-semibold text-slate-700 dark:text-emerald-100 truncate">
                        {label}
                      </div>
                      <div className="text-[10px] text-slate-400 dark:text-emerald-200/50 truncate">
                        {s.moduleLabel}
                        {s.code ? ` · ${s.code}` : ""}
                      </div>
                    </div>
                    <span className="h-6 w-6 rounded-lg bg-slate-100 dark:bg-emerald-300/[0.08] text-slate-500 dark:text-emerald-200/70 flex items-center justify-center shrink-0">
                      <Plus className="h-3 w-3" />
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-1.5">
      <div className="px-2 flex items-center justify-between text-[10px] font-bold uppercase tracking-[0.10em] text-slate-400 dark:text-emerald-200/50">
        <span>Pinned ({items.length})</span>
        {items.length > 1 && (
          <span className="text-[9.5px] font-medium normal-case tracking-normal opacity-75">
            Drag to reorder
          </span>
        )}
      </div>
      <div className="space-y-0.5">
        {items.map((item, idx) => {
          const active = activePath === item.href;
          const isDragging = draggingHref === item.href;
          const isDropTarget = dragOverHref === item.href && draggingHref !== item.href;

          return (
            <div
              key={item.href}
              draggable={items.length > 1}
              onDragStart={(e) => {
                setDraggingHref(item.href);
                e.dataTransfer.effectAllowed = "move";
                e.dataTransfer.setData("text/plain", item.href);
              }}
              onDragOver={(e) => {
                e.preventDefault();
                e.dataTransfer.dropEffect = "move";
                if (dragOverHref !== item.href) setDragOverHref(item.href);
              }}
              onDragLeave={() => {
                if (dragOverHref === item.href) setDragOverHref(null);
              }}
              onDrop={(e) => {
                e.preventDefault();
                const fromHref = draggingHref || e.dataTransfer.getData("text/plain");
                if (fromHref && fromHref !== item.href) {
                  onReorderPin(fromHref, item.href);
                }
                setDraggingHref(null);
                setDragOverHref(null);
              }}
              onDragEnd={() => {
                setDraggingHref(null);
                setDragOverHref(null);
              }}
              className={`group/pin relative flex items-center rounded-xl transition-all ${
                isDragging ? "opacity-45 scale-[0.98]" : ""
              } ${
                isDropTarget
                  ? "ring-2 ring-indigo-500/70 dark:ring-emerald-400/70 bg-indigo-50/50 dark:bg-emerald-500/10"
                  : ""
              }`}
            >
              <Link
                href={item.href}
                prefetch={false}
                onClick={() => {
                  onSelectHref(item.href);
                  onNavigate?.();
                }}
                aria-current={active ? "page" : undefined}
                className={`flex-1 flex items-center gap-2 rounded-xl pl-2 pr-14 py-2 min-w-0 transition-colors ${
                  active
                    ? "bg-indigo-50/90 dark:bg-emerald-500/18 border border-indigo-200/85 dark:border-emerald-400/35 text-indigo-700 dark:text-emerald-50 font-semibold"
                    : "border border-transparent text-slate-700 dark:text-emerald-100/82 hover:bg-slate-100/80 dark:hover:bg-emerald-300/[0.06] hover:text-slate-950 dark:hover:text-emerald-50"
                }`}
              >
                {items.length > 1 ? (
                  <GripVertical className="h-3.5 w-3.5 text-slate-300 dark:text-emerald-200/30 group-hover/pin:text-slate-400 dark:group-hover/pin:text-emerald-200/60 shrink-0 cursor-grab active:cursor-grabbing" />
                ) : (
                  <Star className="h-3.5 w-3.5 text-amber-500 dark:text-amber-400 fill-current shrink-0" />
                )}
                <div className="min-w-0 flex-1">
                  <div className="text-[12px] font-semibold truncate leading-tight">
                    {item.label}
                  </div>
                  {(item.moduleLabel || item.code) && (
                    <div className="flex items-center gap-1.5 text-[10px] text-slate-400 dark:text-emerald-200/50 truncate mt-0.5">
                      {item.moduleLabel && <span className="truncate">{item.moduleLabel}</span>}
                      {item.code && (
                        <span className="font-mono text-[9.5px] opacity-80">{item.code}</span>
                      )}
                    </div>
                  )}
                </div>
              </Link>

              {/* Inline Reorder & Unpin Controls */}
              <div className="absolute right-1.5 flex items-center gap-0.5 opacity-0 group-hover/pin:opacity-100 focus-within:opacity-100 transition-opacity">
                {items.length > 1 && idx > 0 && (
                  <button
                    type="button"
                    onClick={() => onMovePinByDelta(item.href, -1)}
                    title="Move up"
                    aria-label={`Move ${item.label} up`}
                    className="p-1 rounded-md text-slate-400 hover:text-indigo-600 dark:text-emerald-200/50 dark:hover:text-emerald-200 hover:bg-white/80 dark:hover:bg-emerald-300/10 transition"
                  >
                    <ArrowUp className="h-3 w-3" />
                  </button>
                )}
                {items.length > 1 && idx < items.length - 1 && (
                  <button
                    type="button"
                    onClick={() => onMovePinByDelta(item.href, 1)}
                    title="Move down"
                    aria-label={`Move ${item.label} down`}
                    className="p-1 rounded-md text-slate-400 hover:text-indigo-600 dark:text-emerald-200/50 dark:hover:text-emerald-200 hover:bg-white/80 dark:hover:bg-emerald-300/10 transition"
                  >
                    <ArrowDown className="h-3 w-3" />
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => onTogglePin(item)}
                  title="Remove pin"
                  aria-label={`Unpin ${item.label}`}
                  className="p-1 rounded-md text-slate-400 hover:text-rose-500 dark:text-emerald-200/50 dark:hover:text-rose-300 hover:bg-rose-50/80 dark:hover:bg-rose-500/10 transition"
                >
                  <Trash2 className="h-3 w-3" />
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

interface RecentViewProps {
  items: RecentNavEntry[];
  activePath: string;
  pinnedHrefSet: Set<string>;
  onSelectHref: (href: string) => void;
  onTogglePin: (entry: { href: string; label: string; code?: string; moduleLabel?: string }) => void;
  onClearRecent: () => void;
  onNavigate?: () => void;
}

export function SidebarRecentView({
  items,
  activePath,
  pinnedHrefSet,
  onSelectHref,
  onTogglePin,
  onClearRecent,
  onNavigate,
}: RecentViewProps) {
  if (items.length === 0) {
    return (
      <div className="px-1.5 py-5">
        <div className="rounded-xl border border-dashed border-slate-200/90 dark:border-emerald-300/[0.13] bg-slate-50/70 dark:bg-emerald-300/[0.02] p-4 text-center space-y-2">
          <div className="mx-auto h-9 w-9 rounded-xl bg-slate-100 dark:bg-emerald-300/[0.08] border border-slate-200/80 dark:border-emerald-300/[0.12] flex items-center justify-center text-slate-400 dark:text-emerald-200/60">
            <Clock className="h-4 w-4" />
          </div>
          <div className="text-xs font-semibold text-slate-800 dark:text-emerald-50">
            No recent visits yet
          </div>
          <p className="text-[11px] leading-relaxed text-slate-500 dark:text-emerald-200/55">
            Screens and workspaces you open appear here automatically for instant backtracking.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-1.5">
      <div className="px-2 flex items-center justify-between text-[10px] font-bold uppercase tracking-[0.10em] text-slate-400 dark:text-emerald-200/50">
        <span>Recently Visited</span>
        <button
          type="button"
          onClick={onClearRecent}
          className="text-[10px] font-semibold normal-case tracking-normal text-slate-400 hover:text-rose-600 dark:text-emerald-200/50 dark:hover:text-rose-300 transition"
        >
          Clear
        </button>
      </div>
      <div className="space-y-0.5">
        {items.map((item) => {
          const active = activePath === item.href;
          const isPinned = pinnedHrefSet.has(item.href);
          return (
            <div key={item.href} className="group/rec relative flex items-center">
              <Link
                href={item.href}
                prefetch={false}
                onClick={() => {
                  onSelectHref(item.href);
                  onNavigate?.();
                }}
                aria-current={active ? "page" : undefined}
                className={`flex-1 flex items-center gap-2.5 rounded-xl pl-2.5 pr-8 py-2 min-w-0 transition-colors ${
                  active
                    ? "bg-indigo-50/90 dark:bg-emerald-500/18 border border-indigo-200/85 dark:border-emerald-400/35 text-indigo-700 dark:text-emerald-50 font-semibold"
                    : "border border-transparent text-slate-700 dark:text-emerald-100/82 hover:bg-slate-100/80 dark:hover:bg-emerald-300/[0.06] hover:text-slate-950 dark:hover:text-emerald-50"
                }`}
              >
                <Clock
                  className={`h-3.5 w-3.5 shrink-0 ${
                    active
                      ? "text-indigo-600 dark:text-emerald-300"
                      : "text-slate-400 dark:text-emerald-200/45"
                  }`}
                />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5 min-w-0">
                    <span className="text-[12px] font-semibold truncate leading-tight">
                      {item.label}
                    </span>
                    {item.code && (
                      <span className="shrink-0 rounded bg-slate-100 dark:bg-emerald-300/[0.08] px-1 py-0.5 text-[9px] font-mono text-slate-400 dark:text-emerald-200/55 leading-none">
                        {item.code}
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-1.5 text-[10px] text-slate-400 dark:text-emerald-200/50 truncate mt-0.5">
                    {item.moduleLabel && <span className="truncate">{item.moduleLabel}</span>}
                    <span>·</span>
                    <span className="shrink-0">
                      {formatRelativeTime(new Date(item.visitedAt).toISOString())}
                    </span>
                  </div>
                </div>
                {active && (
                  <ChevronRight className="h-3 w-3 text-indigo-600 dark:text-emerald-300 shrink-0" />
                )}
              </Link>

              <button
                type="button"
                onClick={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  onTogglePin(item);
                }}
                title={isPinned ? "Unpin" : "Pin to quick access"}
                aria-label={isPinned ? `Unpin ${item.label}` : `Pin ${item.label}`}
                className={`absolute right-2 p-1 rounded-md transition-opacity ${
                  isPinned
                    ? "opacity-100 text-amber-500 dark:text-amber-400"
                    : "opacity-0 group-hover/rec:opacity-100 text-slate-400 hover:text-amber-500 dark:text-emerald-200/50 dark:hover:text-amber-300"
                }`}
              >
                <Star className={`h-3 w-3 ${isPinned ? "fill-current" : ""}`} />
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
}
