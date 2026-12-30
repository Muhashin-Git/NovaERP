"use client";

import React, { useEffect, useRef } from "react";
import Link from "next/link";
import { Command, CornerDownLeft, SearchX, Star } from "lucide-react";
import type { SidebarSearchCategory, SidebarSearchMatch } from "./types";

function HighlightTokens({ text, query }: { text: string; query: string }) {
  const tokens = query
    .trim()
    .split(/\s+/)
    .map((t) => t.trim())
    .filter(Boolean);
  if (tokens.length === 0) return <>{text}</>;

  const escaped = tokens
    .sort((a, b) => b.length - a.length)
    .map((t) => t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
  const regex = new RegExp(`(${escaped.join("|")})`, "ig");
  const parts = text.split(regex);

  return (
    <>
      {parts.map((part, i) =>
        i % 2 === 1 ? (
          <mark key={i} className="sidebar-search-mark">
            {part}
          </mark>
        ) : (
          <React.Fragment key={i}>{part}</React.Fragment>
        )
      )}
    </>
  );
}

interface SidebarSearchResultsProps {
  query: string;
  matches: SidebarSearchMatch[];
  allCategoryCounts: Record<SidebarSearchCategory, number>;
  selectedCategory: SidebarSearchCategory;
  highlightedIndex: number;
  activePath: string;
  pinnedHrefSet: Set<string>;
  onSelectCategory: (cat: SidebarSearchCategory) => void;
  onHoverIndex: (idx: number) => void;
  onSelect: (match: SidebarSearchMatch) => void;
  onTogglePin: (entry: {
    href: string;
    label: string;
    code?: string;
    moduleLabel?: string;
  }) => void;
  onOpenCommandPalette?: () => void;
}

const CATEGORY_TABS: Array<{ id: SidebarSearchCategory; label: string }> = [
  { id: "all", label: "All" },
  { id: "forms", label: "Forms" },
  { id: "reports", label: "Reports" },
  { id: "modules", label: "Modules" },
];

export function SidebarSearchResults({
  query,
  matches,
  allCategoryCounts,
  selectedCategory,
  highlightedIndex,
  activePath,
  pinnedHrefSet,
  onSelectCategory,
  onHoverIndex,
  onSelect,
  onTogglePin,
  onOpenCommandPalette,
}: SidebarSearchResultsProps) {
  const itemRefs = useRef<Array<HTMLDivElement | null>>([]);

  useEffect(() => {
    const el = itemRefs.current[highlightedIndex];
    if (el) {
      el.scrollIntoView({ block: "nearest", behavior: "smooth" });
    }
  }, [highlightedIndex]);

  const activeCategoryCount = (["forms", "reports", "modules"] as const).filter(
    (k) => allCategoryCounts[k] > 0
  ).length;

  if (allCategoryCounts.all === 0) {
    return (
      <div className="px-3 py-8 text-center space-y-3">
        <div className="mx-auto h-10 w-10 rounded-xl bg-slate-100 dark:bg-emerald-300/[0.06] border border-slate-200/80 dark:border-emerald-300/[0.10] flex items-center justify-center text-slate-400 dark:text-emerald-200/50">
          <SearchX className="h-4 w-4" />
        </div>
        <div className="space-y-1">
          <p className="text-xs font-semibold text-slate-700 dark:text-emerald-100">
            No screens match &ldquo;{query}&rdquo;
          </p>
          <p className="text-[11px] text-slate-400 dark:text-emerald-200/50 leading-relaxed">
            Try multi-word terms or a T-code like{" "}
            <span className="font-mono text-slate-600 dark:text-emerald-200/80">
              MM-TRN-01
            </span>{" "}
            or{" "}
            <span className="font-mono text-slate-600 dark:text-emerald-200/80">
              sl pos
            </span>
          </p>
        </div>
        {onOpenCommandPalette && (
          <button
            type="button"
            onClick={onOpenCommandPalette}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200/90 dark:border-emerald-300/15 bg-white dark:bg-emerald-300/[0.06] hover:border-indigo-300 dark:hover:border-emerald-400/35 px-2.5 py-1.5 text-[11px] font-semibold text-slate-700 dark:text-emerald-100 transition"
          >
            <Command className="h-3 w-3 text-indigo-500 dark:text-emerald-300" />
            Open Command Palette
            <kbd className="kbd-chip ml-0.5">⌘K</kbd>
          </button>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-2">
      {/* Scope Category Filter Chips */}
      {activeCategoryCount > 1 && (
        <div className="flex items-center gap-1 overflow-x-auto no-scrollbar px-1">
          {CATEGORY_TABS.filter(
            (tab) => tab.id === "all" || allCategoryCounts[tab.id] > 0
          ).map((tab) => {
            const active = selectedCategory === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => onSelectCategory(tab.id)}
                className={`inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[10.5px] font-semibold whitespace-nowrap transition-all shrink-0 ${
                  active
                    ? "bg-indigo-600 dark:bg-emerald-500 text-white shadow-xs"
                    : "bg-slate-100/90 dark:bg-emerald-300/[0.06] text-slate-600 dark:text-emerald-200/70 hover:bg-slate-200/70 dark:hover:bg-emerald-300/[0.11]"
                }`}
              >
                <span>{tab.label}</span>
                <span
                  className={`font-mono text-[9px] ${
                    active ? "opacity-85" : "opacity-60"
                  }`}
                >
                  {allCategoryCounts[tab.id]}
                </span>
              </button>
            );
          })}
        </div>
      )}

      {/* Results Header */}
      <div className="px-2 flex items-center justify-between text-[10px] font-bold uppercase tracking-[0.10em] text-slate-400 dark:text-emerald-200/50">
        <span>
          {matches.length} {matches.length === 1 ? "Match" : "Matches"}
        </span>
        <span className="inline-flex items-center gap-1 font-mono font-medium normal-case tracking-normal text-[9.5px] opacity-80">
          ↑↓ select · <CornerDownLeft className="h-2.5 w-2.5" /> open
        </span>
      </div>

      {/* Results List */}
      <div className="space-y-0.5" role="listbox" aria-label="Menu search results">
        {matches.map((match, idx) => {
          const isHighlighted = idx === highlightedIndex;
          const isCurrent = activePath === match.href;
          const isPinned = pinnedHrefSet.has(match.href);
          const Icon = match.icon;

          return (
            <div
              key={match.id}
              ref={(el) => {
                itemRefs.current[idx] = el;
              }}
              role="option"
              aria-selected={isHighlighted}
              onMouseEnter={() => onHoverIndex(idx)}
              className="group/res relative flex items-center"
            >
              <Link
                href={match.href}
                prefetch={false}
                onClick={() => onSelect(match)}
                className={`flex-1 flex items-start gap-2.5 rounded-xl pl-2.5 pr-8 py-2 min-w-0 transition-colors ${
                  isHighlighted
                    ? "bg-indigo-50/95 dark:bg-emerald-500/20 text-indigo-900 dark:text-emerald-50 ring-1 ring-inset ring-indigo-200/90 dark:ring-emerald-400/35"
                    : isCurrent
                    ? "bg-slate-100/90 dark:bg-emerald-300/[0.08] text-slate-900 dark:text-emerald-50"
                    : "text-slate-700 dark:text-emerald-100/80 hover:bg-slate-100/75 dark:hover:bg-emerald-300/[0.06]"
                }`}
              >
                <span
                  className={`mt-0.5 h-6 w-6 rounded-lg flex items-center justify-center shrink-0 border ${
                    isHighlighted
                      ? "bg-white dark:bg-emerald-500/25 border-indigo-200/80 dark:border-emerald-400/35 text-indigo-600 dark:text-emerald-300"
                      : "bg-slate-50 dark:bg-emerald-300/[0.06] border-slate-200/70 dark:border-emerald-300/[0.10] text-slate-500 dark:text-emerald-200/65"
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                </span>

                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5 min-w-0">
                    <span className="text-[12px] font-semibold truncate">
                      <HighlightTokens text={match.label} query={query} />
                    </span>
                    {match.code && (
                      <span className="shrink-0 rounded bg-slate-100 dark:bg-emerald-300/[0.10] px-1 py-0.5 text-[9px] font-mono font-semibold text-slate-500 dark:text-emerald-200/75">
                        <HighlightTokens text={match.code} query={query} />
                      </span>
                    )}
                  </div>
                  <div className="text-[10.5px] text-slate-400 dark:text-emerald-200/55 truncate mt-0.5">
                    {match.breadcrumb}
                  </div>
                </div>
              </Link>

              <button
                type="button"
                onClick={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  onTogglePin({
                    href: match.href,
                    label: match.label,
                    code: match.code,
                    moduleLabel: match.breadcrumb.split(" › ")[0],
                  });
                }}
                title={isPinned ? "Unpin" : "Pin to quick access"}
                aria-label={isPinned ? `Unpin ${match.label}` : `Pin ${match.label}`}
                className={`absolute right-2 top-1/2 -translate-y-1/2 p-1 rounded-md transition-opacity ${
                  isPinned
                    ? "opacity-100 text-amber-500 dark:text-amber-400"
                    : "opacity-0 group-hover/res:opacity-100 focus:opacity-100 text-slate-400 hover:text-amber-500 dark:text-emerald-200/50 dark:hover:text-amber-300"
                }`}
              >
                <Star className={`h-3.5 w-3.5 ${isPinned ? "fill-current" : ""}`} />
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
}
