"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import { ArrowLeft, ArrowUpRight, Star } from "lucide-react";
import { APPLE_EASE } from "@/config/motion";
import type {
  ErpMenuGroup,
  ErpModuleDefinition,
  ErpScreenItem,
} from "@/modules/shared/types";
import { getGroupIcon, getSubGroupIcon } from "./icons";

interface SidebarModuleFocusProps {
  moduleDef: ErpModuleDefinition;
  groups: ErpMenuGroup[];
  activePath: string;
  pinnedHrefSet: Set<string>;
  showTCodes: boolean;
  onBack: () => void;
  onSelectHref: (href: string, moduleKey?: string) => void;
  onTogglePin: (entry: {
    href: string;
    label: string;
    code?: string;
    moduleLabel?: string;
  }) => void;
  onNavigate?: () => void;
}

interface FilterOption {
  id: string;
  label: string;
  count: number;
}

export function SidebarModuleFocus({
  moduleDef,
  groups,
  activePath,
  pinnedHrefSet,
  showTCodes,
  onBack,
  onSelectHref,
  onTogglePin,
  onNavigate,
}: SidebarModuleFocusProps) {
  const [selectedFilter, setSelectedFilter] = useState<string>("all");

  // Reset filter when switching focused module
  useEffect(() => {
    setSelectedFilter("all");
  }, [moduleDef.key]);

  // Build dynamic category pills (Setup / Transaction / Reports, or UAC pillar keys)
  const filterOptions = useMemo<FilterOption[]>(() => {
    const opts: FilterOption[] = [];
    let total = 0;

    for (const group of groups) {
      if (group.subGroups) {
        for (const sub of group.subGroups) {
          total += sub.items.length;
          opts.push({
            id: `sub:${sub.key}`,
            label: sub.label,
            count: sub.items.length,
          });
        }
      }
      if (group.items) {
        total += group.items.length;
        opts.push({
          id: `grp:${group.key}`,
          label: group.label,
          count: group.items.length,
        });
      }
    }

    return [{ id: "all", label: "All", count: total }, ...opts];
  }, [groups]);

  const sections = useMemo(() => {
    const list: Array<{
      id: string;
      title: string;
      iconKind: "group" | "sub";
      iconKey: string;
      items: ErpScreenItem[];
    }> = [];

    for (const group of groups) {
      if (group.subGroups) {
        for (const sub of group.subGroups) {
          const id = `sub:${sub.key}`;
          if (selectedFilter === "all" || selectedFilter === id) {
            list.push({
              id,
              title: `${group.label} · ${sub.label}`,
              iconKind: "sub",
              iconKey: sub.key,
              items: sub.items,
            });
          }
        }
      }
      if (group.items) {
        const id = `grp:${group.key}`;
        if (selectedFilter === "all" || selectedFilter === id) {
          list.push({
            id,
            title: group.label,
            iconKind: "group",
            iconKey: group.key,
            items: group.items,
          });
        }
      }
    }

    return list;
  }, [groups, selectedFilter]);

  const isOverviewActive = activePath === moduleDef.href;
  const Icon = moduleDef.icon;

  return (
    <motion.div
      key={`focus-${moduleDef.key}`}
      initial={{ opacity: 0, x: 14 }}
      animate={{ opacity: 1, x: 0 }}
      exit={{ opacity: 0, x: -10 }}
      transition={{ duration: 0.2, ease: APPLE_EASE }}
      className="space-y-3"
    >
      {/* Back to All Workspaces Bar */}
      <div className="flex items-center justify-between gap-2 px-0.5">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-1.5 rounded-lg px-2 py-1 text-[11.5px] font-semibold text-slate-600 dark:text-emerald-200/75 hover:text-indigo-700 dark:hover:text-emerald-100 hover:bg-slate-100/90 dark:hover:bg-emerald-300/[0.08] transition active:scale-95"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          All Workspaces
        </button>
        <kbd className="kbd-chip">{moduleDef.shortcut}</kbd>
      </div>

      {/* Focused Module Identity Card */}
      <Link
        href={moduleDef.href}
        prefetch={false}
        onClick={() => {
          onSelectHref(moduleDef.href, moduleDef.key);
          onNavigate?.();
        }}
        className={`group flex items-center gap-2.5 rounded-xl p-2.5 border transition-all ${
          isOverviewActive
            ? "bg-indigo-50/90 dark:bg-emerald-500/18 border-indigo-200/90 dark:border-emerald-400/35 shadow-xs"
            : "bg-slate-50/80 dark:bg-emerald-300/[0.035] border-slate-200/80 dark:border-emerald-300/[0.10] hover:border-indigo-300/80 dark:hover:border-emerald-400/30 hover:bg-white dark:hover:bg-emerald-300/[0.06]"
        }`}
      >
        <span
          className={`h-9 w-9 rounded-xl border flex items-center justify-center shrink-0 ${moduleDef.accentWrap}`}
        >
          <Icon className="h-4 w-4" />
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5">
            <span className="text-[12.5px] font-bold text-slate-900 dark:text-emerald-50 truncate">
              {moduleDef.label}
            </span>
            <ArrowUpRight className="h-3 w-3 text-slate-400 group-hover:text-indigo-600 dark:group-hover:text-emerald-300 shrink-0 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
          </div>
          <div className="text-[10.5px] text-slate-500 dark:text-emerald-200/55 truncate mt-0.5">
            Module Overview · {filterOptions[0]?.count ?? 0} screens
          </div>
        </div>
      </Link>

      {/* Dynamic Category Filter Chips */}
      {filterOptions.length > 2 && (
        <div className="flex items-center gap-1 overflow-x-auto no-scrollbar pb-0.5 px-0.5">
          {filterOptions.map((opt) => {
            const active = selectedFilter === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => setSelectedFilter(opt.id)}
                className={`inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[10.5px] font-semibold whitespace-nowrap transition-all shrink-0 ${
                  active
                    ? "bg-indigo-600 dark:bg-emerald-500 text-white shadow-xs"
                    : "bg-slate-100/90 dark:bg-emerald-300/[0.06] text-slate-600 dark:text-emerald-200/70 hover:bg-slate-200/70 dark:hover:bg-emerald-300/[0.11] hover:text-slate-900 dark:hover:text-emerald-50"
                }`}
              >
                <span>{opt.label}</span>
                <span
                  className={`font-mono text-[9px] ${
                    active ? "opacity-85" : "opacity-60"
                  }`}
                >
                  {opt.count}
                </span>
              </button>
            );
          })}
        </div>
      )}

      {/* Full-Width Focused Screen Groups */}
      <div className="space-y-3">
        {sections.map((sec) => {
          const SecIcon =
            sec.iconKind === "sub"
              ? getSubGroupIcon(sec.iconKey)
              : getGroupIcon(sec.iconKey);

          return (
            <div key={sec.id} className="space-y-1">
              <div className="px-2 flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.10em] text-slate-400 dark:text-emerald-200/50 truncate">
                  <SecIcon className="h-3 w-3 text-indigo-500/75 dark:text-emerald-300/70 shrink-0" />
                  <span className="truncate">{sec.title}</span>
                </span>
                <span className="text-[9.5px] font-mono text-slate-400 dark:text-emerald-200/45 shrink-0">
                  {sec.items.length}
                </span>
              </div>

              <div className="space-y-0.5">
                {sec.items.map((screen) => {
                  const isActive = activePath === screen.href;
                  const isPinned = pinnedHrefSet.has(screen.href);
                  return (
                    <div
                      key={screen.href}
                      className="group/fitem relative flex items-center"
                    >
                      <Link
                        href={screen.href}
                        prefetch={false}
                        aria-current={isActive ? "page" : undefined}
                        onClick={() => {
                          onSelectHref(screen.href);
                          onNavigate?.();
                        }}
                        title={`${screen.label} (${screen.code})`}
                        className={`relative flex-1 flex items-center gap-2 rounded-xl pl-2.5 pr-7 py-2 text-[12px] min-w-0 transition-colors ${
                          isActive
                            ? "bg-indigo-50/95 dark:bg-emerald-500/20 text-indigo-700 dark:text-emerald-50 font-semibold ring-1 ring-inset ring-indigo-200/90 dark:ring-emerald-400/35"
                            : "text-slate-600 dark:text-emerald-100/78 font-medium hover:text-slate-950 dark:hover:text-emerald-50 hover:bg-slate-100/80 dark:hover:bg-emerald-300/[0.06]"
                        }`}
                      >
                        <span
                          className={`h-1.5 w-1.5 rounded-full shrink-0 transition-all ${
                            isActive
                              ? "bg-indigo-600 dark:bg-emerald-300 ring-2 ring-indigo-500/25 dark:ring-emerald-300/25"
                              : "bg-slate-300 dark:bg-emerald-300/30 group-hover/fitem:bg-indigo-500 dark:group-hover/fitem:bg-emerald-300"
                          }`}
                        />
                        <span className="truncate flex-1">{screen.label}</span>
                        {showTCodes && screen.code && (
                          <span
                            className={`shrink-0 rounded px-1 py-0.5 text-[9px] font-mono leading-none transition-opacity group-hover/fitem:opacity-0 ${
                              isActive
                                ? "bg-indigo-100/90 dark:bg-emerald-400/20 text-indigo-700 dark:text-emerald-200"
                                : "bg-slate-100 dark:bg-emerald-300/[0.07] text-slate-400 dark:text-emerald-200/50"
                            }`}
                          >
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
                            moduleLabel: moduleDef.shortLabel,
                          });
                        }}
                        title={isPinned ? "Unpin screen" : "Pin to quick access"}
                        aria-label={
                          isPinned ? `Unpin ${screen.label}` : `Pin ${screen.label}`
                        }
                        className={`absolute right-1.5 z-20 p-1 rounded-md transition-opacity ${
                          isPinned
                            ? "opacity-100 text-amber-500 dark:text-amber-400"
                            : "opacity-0 group-hover/fitem:opacity-100 text-slate-400 hover:text-amber-500 dark:text-emerald-200/45 dark:hover:text-amber-300"
                        }`}
                      >
                        <Star
                          className={`h-3 w-3 ${isPinned ? "fill-current" : ""}`}
                        />
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>
    </motion.div>
  );
}
