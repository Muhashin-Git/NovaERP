"use client";

import React, { useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowUpRight, Clock, Search, Star, Trash2 } from "lucide-react";
import { APPLE_EASE } from "@/config/motion";
import { formatRelativeTime } from "@/lib/format";
import { getGroupIcon, getSubGroupIcon } from "./icons";
import type { FlyoutAnchorState, PinnedNavEntry, RecentNavEntry } from "./types";

interface CollapsedFlyoutPortalProps {
  flyout: FlyoutAnchorState | null;
  activePath: string;
  pinnedItems: PinnedNavEntry[];
  recentItems: RecentNavEntry[];
  pinnedHrefSet: Set<string>;
  showTCodes: boolean;
  onKeepOpen: () => void;
  onScheduleClose: () => void;
  onSelectHref: (href: string, moduleKey?: string) => void;
  onTogglePin: (entry: {
    href: string;
    label: string;
    code?: string;
    moduleLabel?: string;
  }) => void;
  onClearRecent?: () => void;
  onCloseImmediate: () => void;
}

export function CollapsedFlyoutPortal({
  flyout,
  activePath,
  pinnedItems,
  recentItems,
  pinnedHrefSet,
  showTCodes,
  onKeepOpen,
  onScheduleClose,
  onSelectHref,
  onTogglePin,
  onClearRecent,
  onCloseImmediate,
}: CollapsedFlyoutPortalProps) {
  const [mounted, setMounted] = useState(false);
  const [filterQuery, setFilterQuery] = useState("");
  const panelRef = useRef<HTMLDivElement>(null);
  const [coords, setCoords] = useState<{ top: number; left: number }>({
    top: 0,
    left: 76,
  });

  useEffect(() => {
    setMounted(true);
  }, []);

  // Reset quick filter whenever switching hovered module
  useEffect(() => {
    setFilterQuery("");
  }, [flyout?.moduleDef?.key, flyout?.label, flyout?.kind]);

  useLayoutEffect(() => {
    if (!flyout) return;
    const viewportH = window.innerHeight;
    const left = flyout.rect.right + 10;

    if (flyout.kind === "tooltip") {
      const centerTop = flyout.rect.top + flyout.rect.height / 2;
      setCoords({
        left,
        top: Math.max(12, Math.min(viewportH - 48, centerTop)),
      });
      return;
    }

    const panelHeight = panelRef.current?.offsetHeight ?? 360;
    const margin = 12;
    let top = flyout.rect.top - 6;
    if (top + panelHeight > viewportH - margin) {
      top = Math.max(margin, viewportH - panelHeight - margin);
    }
    setCoords({ left, top });
  }, [flyout, filterQuery]);

  if (!mounted) return null;

  const q = filterQuery.trim().toLowerCase();

  return createPortal(
    <AnimatePresence>
      {/* Crisp Tooltip for Single-Page Items & Rail Utilities */}
      {flyout && flyout.kind === "tooltip" && (
        <motion.div
          key={`tip-${flyout.label}`}
          initial={{ opacity: 0, x: -4, scale: 0.97 }}
          animate={{ opacity: 1, x: 0, scale: 1 }}
          exit={{ opacity: 0, x: -4, scale: 0.97 }}
          transition={{ duration: 0.13, ease: APPLE_EASE }}
          style={{
            position: "fixed",
            left: coords.left,
            top: coords.top,
            transform: "translateY(-50%)",
          }}
          className="pointer-events-none z-[80] max-w-[244px] rounded-xl bg-slate-900/95 dark:bg-[#0b231c]/98 border border-slate-800 dark:border-emerald-300/20 px-3 py-2 text-white dark:text-emerald-50 shadow-[0_14px_34px_-8px_rgba(2,6,23,0.45)] backdrop-blur-xl"
        >
          <div className="flex items-center justify-between gap-2.5">
            <span className="text-xs font-semibold leading-tight truncate">
              {flyout.label}
            </span>
            <div className="flex items-center gap-1.5 shrink-0">
              {typeof flyout.badgeCount === "number" && flyout.badgeCount > 0 && (
                <span className="rounded-full bg-indigo-500/30 dark:bg-emerald-400/25 px-1.5 py-0.5 text-[10px] font-bold tabular-nums text-indigo-200 dark:text-emerald-200">
                  {flyout.badgeCount}
                </span>
              )}
              {flyout.shortcut && (
                <kbd className="rounded bg-white/10 dark:bg-emerald-300/15 px-1.5 py-0.5 text-[9.5px] font-mono text-slate-200 dark:text-emerald-200">
                  {flyout.shortcut}
                </kbd>
              )}
            </div>
          </div>
          {flyout.description && (
            <p className="mt-1 text-[10.5px] leading-snug text-slate-300/85 dark:text-emerald-200/65 line-clamp-2">
              {flyout.description}
            </p>
          )}
        </motion.div>
      )}

      {/* Pinned Shortcuts Flyout for Collapsed Rail */}
      {flyout && flyout.kind === "pinned" && (
        <motion.div
          ref={panelRef}
          key="flyout-pinned"
          initial={{ opacity: 0, x: -6, scale: 0.98 }}
          animate={{ opacity: 1, x: 0, scale: 1 }}
          exit={{ opacity: 0, x: -6, scale: 0.98 }}
          transition={{ duration: 0.15, ease: APPLE_EASE }}
          onMouseEnter={onKeepOpen}
          onMouseLeave={onScheduleClose}
          style={{
            position: "fixed",
            left: coords.left - 8,
            top: coords.top,
          }}
          className="pl-2 z-[80]"
        >
          <div className="w-[272px] rounded-2xl glass-elevated overflow-hidden shadow-[0_24px_60px_-14px_rgba(15,23,42,0.24)] dark:shadow-[0_28px_72px_-14px_rgba(0,0,0,0.92)]">
            <div className="top-sheen" />
            <div className="px-3.5 py-2.5 border-b border-slate-200/75 dark:border-emerald-300/[0.10] bg-slate-50/80 dark:bg-emerald-300/[0.04] flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 text-[12px] font-bold text-slate-900 dark:text-emerald-50">
                <Star className="h-3.5 w-3.5 text-amber-500 dark:text-amber-400 fill-current" />
                Pinned Shortcuts
              </span>
              <span className="text-[10px] font-mono text-slate-400 dark:text-emerald-200/50">
                {pinnedItems.length}
              </span>
            </div>
            <div className="p-2 max-h-[58vh] overflow-y-auto sidebar-scroll space-y-0.5">
              {pinnedItems.length === 0 ? (
                <p className="px-2.5 py-4 text-center text-[11px] text-slate-500 dark:text-emerald-200/55">
                  No pinned workspaces yet. Hover any screen to star it.
                </p>
              ) : (
                pinnedItems.map((item) => {
                  const active = activePath === item.href;
                  return (
                    <div
                      key={item.href}
                      className="group/fpin relative flex items-center"
                    >
                      <Link
                        href={item.href}
                        prefetch={false}
                        onClick={() => {
                          onSelectHref(item.href);
                          onCloseImmediate();
                        }}
                        className={`flex-1 flex items-center gap-2 rounded-lg pl-2.5 pr-7 py-1.5 text-[11.5px] min-w-0 transition-colors ${
                          active
                            ? "bg-indigo-50 dark:bg-emerald-500/20 text-indigo-700 dark:text-emerald-100 font-semibold"
                            : "text-slate-600 dark:text-emerald-100/78 hover:bg-slate-100/90 dark:hover:bg-emerald-300/[0.08] hover:text-slate-950 dark:hover:text-emerald-50"
                        }`}
                      >
                        <span
                          className={`h-1.5 w-1.5 rounded-full shrink-0 ${
                            active
                              ? "bg-indigo-600 dark:bg-emerald-300"
                              : "bg-amber-400 dark:bg-amber-300/80"
                          }`}
                        />
                        <span className="truncate flex-1">{item.label}</span>
                        {showTCodes && item.code && (
                          <span className="font-mono text-[9px] text-slate-400 dark:text-emerald-200/50 shrink-0 group-hover/fpin:opacity-0 transition-opacity">
                            {item.code}
                          </span>
                        )}
                      </Link>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.preventDefault();
                          e.stopPropagation();
                          onTogglePin(item);
                        }}
                        title="Unpin"
                        aria-label={`Unpin ${item.label}`}
                        className="absolute right-1.5 p-1 rounded-md opacity-0 group-hover/fpin:opacity-100 text-slate-400 hover:text-rose-500 dark:text-emerald-200/50 dark:hover:text-rose-300 transition"
                      >
                        <Trash2 className="h-3 w-3" />
                      </button>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </motion.div>
      )}

      {/* Recent Visits Flyout for Collapsed Rail */}
      {flyout && flyout.kind === "recent" && (
        <motion.div
          ref={panelRef}
          key="flyout-recent"
          initial={{ opacity: 0, x: -6, scale: 0.98 }}
          animate={{ opacity: 1, x: 0, scale: 1 }}
          exit={{ opacity: 0, x: -6, scale: 0.98 }}
          transition={{ duration: 0.15, ease: APPLE_EASE }}
          onMouseEnter={onKeepOpen}
          onMouseLeave={onScheduleClose}
          style={{
            position: "fixed",
            left: coords.left - 8,
            top: coords.top,
          }}
          className="pl-2 z-[80]"
        >
          <div className="w-[276px] rounded-2xl glass-elevated overflow-hidden shadow-[0_24px_60px_-14px_rgba(15,23,42,0.24)] dark:shadow-[0_28px_72px_-14px_rgba(0,0,0,0.92)]">
            <div className="top-sheen" />
            <div className="px-3.5 py-2.5 border-b border-slate-200/75 dark:border-emerald-300/[0.10] bg-slate-50/80 dark:bg-emerald-300/[0.04] flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 text-[12px] font-bold text-slate-900 dark:text-emerald-50">
                <Clock className="h-3.5 w-3.5 text-indigo-500 dark:text-emerald-300" />
                Recently Visited
              </span>
              {recentItems.length > 0 && onClearRecent && (
                <button
                  type="button"
                  onClick={onClearRecent}
                  className="text-[10px] font-semibold text-slate-400 hover:text-rose-500 dark:text-emerald-200/50 dark:hover:text-rose-300 transition"
                >
                  Clear
                </button>
              )}
            </div>
            <div className="p-2 max-h-[58vh] overflow-y-auto sidebar-scroll space-y-0.5">
              {recentItems.length === 0 ? (
                <p className="px-2.5 py-4 text-center text-[11px] text-slate-500 dark:text-emerald-200/55">
                  No recent history yet.
                </p>
              ) : (
                recentItems.map((item) => {
                  const active = activePath === item.href;
                  const isPinned = pinnedHrefSet.has(item.href);
                  return (
                    <div
                      key={item.href}
                      className="group/frec relative flex items-center"
                    >
                      <Link
                        href={item.href}
                        prefetch={false}
                        onClick={() => {
                          onSelectHref(item.href);
                          onCloseImmediate();
                        }}
                        className={`flex-1 flex flex-col rounded-lg pl-2.5 pr-7 py-1.5 min-w-0 transition-colors ${
                          active
                            ? "bg-indigo-50 dark:bg-emerald-500/20 text-indigo-700 dark:text-emerald-100 font-semibold"
                            : "text-slate-700 dark:text-emerald-100/80 hover:bg-slate-100/90 dark:hover:bg-emerald-300/[0.08] hover:text-slate-950 dark:hover:text-emerald-50"
                        }`}
                      >
                        <span className="text-[11.5px] font-medium truncate">
                          {item.label}
                        </span>
                        <span className="text-[9.5px] text-slate-400 dark:text-emerald-200/50 truncate">
                          {item.moduleLabel ? `${item.moduleLabel} · ` : ""}
                          {formatRelativeTime(new Date(item.visitedAt).toISOString())}
                        </span>
                      </Link>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.preventDefault();
                          e.stopPropagation();
                          onTogglePin(item);
                        }}
                        title={isPinned ? "Unpin" : "Pin"}
                        aria-label={isPinned ? `Unpin ${item.label}` : `Pin ${item.label}`}
                        className={`absolute right-1.5 p-1 rounded-md transition-opacity ${
                          isPinned
                            ? "opacity-100 text-amber-500 dark:text-amber-400"
                            : "opacity-0 group-hover/frec:opacity-100 text-slate-400 hover:text-amber-500 dark:text-emerald-200/50 dark:hover:text-amber-300"
                        }`}
                      >
                        <Star className={`h-3 w-3 ${isPinned ? "fill-current" : ""}`} />
                      </button>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </motion.div>
      )}

      {/* Rich Module Flyout for Collapsed Rail */}
      {flyout && flyout.kind === "module" && flyout.moduleDef && flyout.groups && (
        <motion.div
          ref={panelRef}
          key={`mod-${flyout.moduleDef.key}`}
          initial={{ opacity: 0, x: -6, scale: 0.98 }}
          animate={{ opacity: 1, x: 0, scale: 1 }}
          exit={{ opacity: 0, x: -6, scale: 0.98 }}
          transition={{ duration: 0.16, ease: APPLE_EASE }}
          onMouseEnter={onKeepOpen}
          onMouseLeave={onScheduleClose}
          style={{
            position: "fixed",
            left: coords.left - 8,
            top: coords.top,
          }}
          className="pl-2 z-[80]"
        >
          <div className="w-[304px] rounded-2xl glass-elevated overflow-hidden shadow-[0_24px_60px_-14px_rgba(15,23,42,0.24)] dark:shadow-[0_28px_72px_-14px_rgba(0,0,0,0.92)]">
            <div className="top-sheen" />

            {/* Module Header */}
            <Link
              href={flyout.moduleDef.href}
              prefetch={false}
              onClick={() => {
                onSelectHref(flyout.moduleDef!.href, flyout.moduleDef!.key);
                onCloseImmediate();
              }}
              className="group/hdr flex items-center justify-between gap-2.5 px-3.5 py-2.5 border-b border-slate-200/75 dark:border-emerald-300/[0.10] bg-slate-50/80 dark:bg-emerald-300/[0.04] hover:bg-indigo-50/60 dark:hover:bg-emerald-500/10 transition-colors"
            >
              <span className="flex items-center gap-2.5 min-w-0">
                <span
                  className={`h-8 w-8 rounded-xl border flex items-center justify-center shrink-0 ${flyout.moduleDef.accentWrap}`}
                >
                  <flyout.moduleDef.icon className="h-4 w-4" />
                </span>
                <span className="min-w-0">
                  <span className="flex items-center gap-1.5 text-[12.5px] font-bold text-slate-900 dark:text-emerald-50 truncate">
                    <span className="truncate">{flyout.moduleDef.label}</span>
                    <ArrowUpRight className="h-3 w-3 opacity-0 -translate-x-0.5 group-hover/hdr:opacity-100 group-hover/hdr:translate-x-0 transition-all text-indigo-500 dark:text-emerald-300 shrink-0" />
                  </span>
                  <span className="block text-[10.5px] text-slate-500 dark:text-emerald-200/55 truncate">
                    {flyout.moduleDef.tagline}
                  </span>
                </span>
              </span>
              <kbd className="kbd-chip shrink-0">{flyout.moduleDef.shortcut}</kbd>
            </Link>

            {/* Mini filter for large modules (6+ screens) */}
            {flyout.groups.reduce(
              (acc, g) =>
                acc +
                (g.items?.length ?? 0) +
                (g.subGroups?.reduce((sAcc, sub) => sAcc + sub.items.length, 0) ?? 0),
              0
            ) >= 6 && (
              <div className="px-2.5 pt-2 pb-1">
                <div className="relative">
                  <Search className="h-3 w-3 text-slate-400 dark:text-emerald-300/60 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={filterQuery}
                    onChange={(e) => setFilterQuery(e.target.value)}
                    placeholder={`Filter ${flyout.moduleDef.shortLabel} or T-code...`}
                    className="w-full rounded-lg border border-slate-200/80 dark:border-emerald-300/[0.12] bg-white/90 dark:bg-[#071813] pl-7 pr-2.5 py-1.5 text-[11.5px] text-slate-800 dark:text-emerald-50 placeholder:text-slate-400 dark:placeholder:text-emerald-200/45 focus:border-indigo-400 dark:focus:border-emerald-400/50 focus:outline-none"
                  />
                </div>
              </div>
            )}

            {/* Grouped Screens */}
            <div className="p-2 max-h-[66vh] overflow-y-auto sidebar-scroll space-y-2.5">
              {flyout.groups.map((group) => {
                const GroupIcon = getGroupIcon(group.key);

                const matchesQuery = (label: string, code: string) => {
                  if (!q) return true;
                  const hay = `${label} ${code} ${code.replace(/-/g, "")}`.toLowerCase();
                  return q
                    .split(/\s+/)
                    .filter(Boolean)
                    .every((tok) => hay.includes(tok));
                };

                const matchedSubGroups = group.subGroups
                  ?.map((sub) => ({
                    ...sub,
                    items: sub.items.filter((s) => matchesQuery(s.label, s.code)),
                  }))
                  .filter((sub) => sub.items.length > 0);

                const matchedItems = group.items
                  ? group.items.filter((s) => matchesQuery(s.label, s.code))
                  : undefined;

                if (
                  (!matchedSubGroups || matchedSubGroups.length === 0) &&
                  (!matchedItems || matchedItems.length === 0)
                ) {
                  return null;
                }

                const renderScreenItem = (screen: {
                  href: string;
                  label: string;
                  code: string;
                }) => {
                  const active = activePath === screen.href;
                  const isPinned = pinnedHrefSet.has(screen.href);
                  return (
                    <div
                      key={screen.href}
                      className="group/item relative flex items-center"
                    >
                      <Link
                        href={screen.href}
                        prefetch={false}
                        onClick={() => {
                          onSelectHref(screen.href);
                          onCloseImmediate();
                        }}
                        className={`flex-1 flex items-center gap-2 rounded-lg pl-2.5 pr-7 py-1.5 text-[11.5px] transition-colors min-w-0 ${
                          active
                            ? "bg-indigo-50 dark:bg-emerald-500/20 text-indigo-700 dark:text-emerald-100 font-semibold"
                            : "text-slate-600 dark:text-emerald-100/75 hover:bg-slate-100/90 dark:hover:bg-emerald-300/[0.08] hover:text-slate-950 dark:hover:text-emerald-50"
                        }`}
                      >
                        <span
                          className={`h-1.5 w-1.5 rounded-full shrink-0 ${
                            active
                              ? "bg-indigo-600 dark:bg-emerald-300"
                              : "bg-slate-300 dark:bg-emerald-300/35"
                          }`}
                        />
                        <span className="truncate flex-1">{screen.label}</span>
                        {showTCodes && screen.code && (
                          <span className="font-mono text-[9px] text-slate-400 dark:text-emerald-200/45 shrink-0 group-hover/item:opacity-0 transition-opacity">
                            {screen.code}
                          </span>
                        )}
                      </Link>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.preventDefault();
                          e.stopPropagation();
                          onTogglePin({
                            href: screen.href,
                            label: screen.label,
                            code: screen.code,
                            moduleLabel: flyout.moduleDef?.shortLabel,
                          });
                        }}
                        title={isPinned ? "Unpin screen" : "Pin to quick access"}
                        aria-label={
                          isPinned ? `Unpin ${screen.label}` : `Pin ${screen.label}`
                        }
                        className={`absolute right-1.5 p-1 rounded-md transition-opacity ${
                          isPinned
                            ? "opacity-100 text-amber-500 dark:text-amber-400"
                            : "opacity-0 group-hover/item:opacity-100 text-slate-400 hover:text-amber-500 dark:text-emerald-200/50 dark:hover:text-amber-300"
                        }`}
                      >
                        <Star
                          className={`h-3 w-3 ${isPinned ? "fill-current" : ""}`}
                        />
                      </button>
                    </div>
                  );
                };

                return (
                  <div key={group.key} className="space-y-1">
                    <div className="px-2 flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.09em] text-slate-400 dark:text-emerald-200/50">
                      <GroupIcon className="h-3 w-3 text-indigo-500/80 dark:text-emerald-300/75" />
                      <span>{group.label}</span>
                    </div>

                    {matchedSubGroups &&
                      matchedSubGroups.map((sub) => {
                        const SubIcon = getSubGroupIcon(sub.key);
                        return (
                          <div key={sub.key} className="pl-1.5 space-y-0.5">
                            <div className="px-2 py-0.5 flex items-center justify-between text-[10px] font-bold uppercase tracking-[0.06em] text-slate-400 dark:text-emerald-200/55">
                              <span className="inline-flex items-center gap-1.5">
                                <SubIcon className="h-3 w-3 opacity-75" />
                                {sub.label}
                              </span>
                              <span className="font-mono text-[9px] opacity-65">
                                {sub.items.length}
                              </span>
                            </div>
                            {sub.items.map(renderScreenItem)}
                          </div>
                        );
                      })}

                    {matchedItems && (
                      <div className="pl-1.5 space-y-0.5">
                        {matchedItems.map(renderScreenItem)}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body
  );
}
