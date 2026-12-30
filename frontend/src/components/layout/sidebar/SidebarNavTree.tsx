"use client";

import React, { memo, useEffect, useMemo, useRef } from "react";
import Link from "next/link";
import { LayoutGroup, motion } from "framer-motion";
import { ArrowRight, ChevronRight, Star } from "lucide-react";
import { isActivePath, NAV_ITEMS, NAV_SECTIONS, type NavItem } from "@/config/navigation";
import { SPRING_NAV_PILL } from "@/config/motion";
import { ERP_MODULE_MAP } from "@/modules/shared/registry";
import type { ErpModuleKey, ErpScreenItem } from "@/modules/shared/types";
import { useAccess } from "@/providers/AccessProvider";
import { getGroupIcon, getSubGroupIcon } from "./icons";
import type { FlyoutAnchorState, PinnedNavEntry, ResolvedNavItem } from "./types";

function SmoothAccordion({
  open,
  children,
}: {
  open: boolean;
  children: React.ReactNode;
}) {
  return (
    <div
      className="sidebar-accordion"
      data-open={open ? "true" : "false"}
      aria-hidden={!open}
    >
      <div className="sidebar-accordion-inner">{children}</div>
    </div>
  );
}

interface LeafScreenRowProps {
  screen: ErpScreenItem;
  moduleShortLabel: string;
  activePath: string;
  layoutId: string;
  showInlineTCode: boolean;
  isPinned: boolean;
  activeLinkRef: React.MutableRefObject<HTMLAnchorElement | null>;
  onSelectHref: (href: string, moduleKey?: string) => void;
  onTogglePin: (entry: {
    href: string;
    label: string;
    code?: string;
    moduleLabel?: string;
  }) => void;
  onNavigate?: () => void;
}

function LeafScreenRow({
  screen,
  moduleShortLabel,
  activePath,
  layoutId,
  showInlineTCode,
  isPinned,
  activeLinkRef,
  onSelectHref,
  onTogglePin,
  onNavigate,
}: LeafScreenRowProps) {
  const screenActive = activePath === screen.href;

  return (
    <div className="group/leaf relative flex items-center">
      <Link
        ref={screenActive ? activeLinkRef : undefined}
        href={screen.href}
        prefetch={false}
        aria-current={screenActive ? "page" : undefined}
        onClick={() => {
          onSelectHref(screen.href);
          onNavigate?.();
        }}
        title={`${screen.label} (${screen.code})`}
        className={`relative flex-1 flex items-center gap-2 rounded-lg pl-2 pr-6 py-1.5 text-[11.5px] min-w-0 select-none transition-[color,background-color,transform] duration-150 active:scale-[0.985] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/40 dark:focus-visible:ring-emerald-400/40 ${
          screenActive
            ? "text-indigo-700 dark:text-emerald-50 font-semibold"
            : "text-slate-600 dark:text-emerald-100/72 hover:text-slate-950 dark:hover:text-emerald-50 hover:bg-slate-100/80 dark:hover:bg-emerald-300/[0.06]"
        }`}
      >
        {screenActive && (
          <motion.span
            layoutId={layoutId}
            transition={SPRING_NAV_PILL}
            className="absolute inset-0 rounded-lg bg-indigo-50/95 dark:bg-emerald-500/20 border border-indigo-200/90 dark:border-emerald-400/35 shadow-[0_1px_4px_-1px_rgba(79,70,229,0.14)] dark:shadow-[0_4px_12px_-4px_rgba(0,106,78,0.5)]"
          />
        )}
        <span
          className={`relative z-10 h-1.5 w-1.5 rounded-full shrink-0 transition-all duration-150 ${
            screenActive
              ? "bg-indigo-600 dark:bg-emerald-300 ring-2 ring-indigo-500/25 dark:ring-emerald-300/25"
              : "bg-slate-300/90 dark:bg-emerald-300/30 group-hover/leaf:bg-indigo-500 dark:group-hover/leaf:bg-emerald-300"
          }`}
        />
        <span className="relative z-10 truncate flex-1">{screen.label}</span>
        {showInlineTCode && screen.code && (
          <span
            className={`relative z-10 shrink-0 rounded px-1 py-0.5 text-[8.5px] font-mono leading-none transition-opacity ${
              isPinned ? "opacity-0" : "group-hover/leaf:opacity-0"
            } ${
              screenActive
                ? "bg-indigo-100/90 dark:bg-emerald-400/20 text-indigo-700 dark:text-emerald-200"
                : "bg-slate-100/90 dark:bg-emerald-300/[0.06] text-slate-400 dark:text-emerald-200/45"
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
            moduleLabel: moduleShortLabel,
          });
        }}
        title={isPinned ? "Unpin screen" : "Pin to quick access"}
        aria-label={isPinned ? `Unpin ${screen.label}` : `Pin ${screen.label}`}
        className={`absolute right-1 z-20 p-1 rounded-md transition-opacity ${
          isPinned
            ? "opacity-100 text-amber-500 dark:text-amber-400"
            : "opacity-0 group-hover/leaf:opacity-100 focus:opacity-100 text-slate-400 hover:text-amber-500 dark:text-emerald-200/45 dark:hover:text-amber-300"
        }`}
      >
        <Star className={`h-2.5 w-2.5 ${isPinned ? "fill-current" : ""}`} />
      </button>
    </div>
  );
}

interface SidebarNavTreeProps {
  activePath: string;
  collapsed: boolean;
  sidebarWidth: number;
  showTCodes: boolean;
  badges: { devices: number; events: number; chat: number };
  layoutId: string;
  expandedNodes: Record<string, boolean>;
  collapsedSections: Record<string, boolean>;
  pinnedItems: PinnedNavEntry[];
  pinnedHrefSet: Set<string>;
  scrollContainerRef?: React.RefObject<HTMLDivElement | null>;
  onToggleNode: (key: string) => void;
  onToggleSection: (section: NavItem["section"]) => void;
  onFocusModule: (moduleKey: ErpModuleKey) => void;
  onSelectHref: (href: string, moduleKey?: string) => void;
  onTogglePin: (entry: {
    href: string;
    label: string;
    code?: string;
    moduleLabel?: string;
  }) => void;
  onOpenPinnedTab?: () => void;
  onShowFlyout?: (state: FlyoutAnchorState) => void;
  onScheduleCloseFlyout?: () => void;
  onNavigate?: () => void;
}

export const SidebarNavTree = memo(function SidebarNavTree({
  activePath,
  collapsed,
  sidebarWidth,
  showTCodes,
  badges,
  layoutId,
  expandedNodes,
  collapsedSections,
  pinnedItems,
  pinnedHrefSet,
  scrollContainerRef,
  onToggleNode,
  onToggleSection,
  onFocusModule,
  onSelectHref,
  onTogglePin,
  onOpenPinnedTab,
  onShowFlyout,
  onScheduleCloseFlyout,
  onNavigate,
}: SidebarNavTreeProps) {
  const activeLinkRef = useRef<HTMLAnchorElement | null>(null);
  const { canAccessNavItem, filterModuleGroups, getDynamicLabel } = useAccess();

  // Gently bring active link into viewport if scrolled out of view
  useEffect(() => {
    if (collapsed) return;
    const timer = setTimeout(() => {
      const el = activeLinkRef.current;
      if (!el) return;
      const container = scrollContainerRef?.current;
      if (container) {
        const elRect = el.getBoundingClientRect();
        const containerRect = container.getBoundingClientRect();
        const margin = 28;
        if (
          elRect.top >= containerRect.top + margin &&
          elRect.bottom <= containerRect.bottom - margin
        ) {
          return;
        }
      }
      el.scrollIntoView({ block: "nearest", behavior: "smooth" });
    }, 240);
    return () => clearTimeout(timer);
  }, [activePath, collapsed, scrollContainerRef]);

  const sectionsData = useMemo(() => {
    return NAV_SECTIONS.map((section) => {
      const entries: ResolvedNavItem[] = [];
      for (const item of NAV_ITEMS) {
        if (item.section !== section || !canAccessNavItem(item)) continue;
        const displayLabel = getDynamicLabel(item.href, item.label);
        const moduleDef = item.moduleKey ? ERP_MODULE_MAP[item.moduleKey] : undefined;

        if (!moduleDef) {
          entries.push({ item, displayLabel, totalScreens: 0 });
          continue;
        }

        const permittedGroups = filterModuleGroups(moduleDef);
        if (permittedGroups.length === 0) continue;

        const totalScreens = permittedGroups.reduce(
          (sum, g) =>
            sum +
            (g.items?.length ?? 0) +
            (g.subGroups?.reduce((sSum, sub) => sSum + sub.items.length, 0) ?? 0),
          0
        );

        entries.push({
          item,
          displayLabel,
          moduleDef,
          permittedGroups,
          totalScreens,
        });
      }

      return { section, entries };
    }).filter((s) => s.entries.length > 0);
  }, [canAccessNavItem, filterModuleGroups, getDynamicLabel]);

  const showInlineTCode = showTCodes && sidebarWidth >= 288;
  const quickPins = !collapsed ? pinnedItems.slice(0, 4) : [];

  return (
    <LayoutGroup id={layoutId}>
      <div className="space-y-4">
        {/* Compact Pinned Quick-Launch Chips Strip */}
        {quickPins.length > 0 && (
          <div className="space-y-1.5">
            <div className="px-2 flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-[9.5px] font-bold uppercase tracking-[0.11em] text-amber-600/90 dark:text-amber-300/80">
                <Star className="h-2.5 w-2.5 fill-current" />
                Quick Access
              </span>
              {pinnedItems.length > 4 && onOpenPinnedTab && (
                <button
                  type="button"
                  onClick={onOpenPinnedTab}
                  className="text-[10px] font-semibold text-indigo-600 dark:text-emerald-300 hover:underline"
                >
                  +{pinnedItems.length - 4} more
                </button>
              )}
            </div>
            <div className="flex flex-wrap gap-1 px-1">
              {quickPins.map((pin) => {
                const isActive = activePath === pin.href;
                return (
                  <Link
                    key={`chip-${pin.href}`}
                    href={pin.href}
                    prefetch={false}
                    title={pin.code ? `${pin.label} (${pin.code})` : pin.label}
                    onClick={() => {
                      onSelectHref(pin.href);
                      onNavigate?.();
                    }}
                    className={`inline-flex items-center gap-1.5 max-w-full rounded-lg border px-2 py-1 text-[11px] font-medium transition-all ${
                      isActive
                        ? "border-indigo-300/90 dark:border-emerald-400/40 bg-indigo-50/95 dark:bg-emerald-500/20 text-indigo-700 dark:text-emerald-100 font-semibold shadow-xs"
                        : "border-slate-200/80 dark:border-emerald-300/[0.10] bg-white/80 dark:bg-emerald-300/[0.035] text-slate-600 dark:text-emerald-100/78 hover:border-indigo-300/70 dark:hover:border-emerald-400/30 hover:text-slate-950 dark:hover:text-emerald-50"
                    }`}
                  >
                    <span
                      className={`h-1.5 w-1.5 rounded-full shrink-0 ${
                        isActive
                          ? "bg-indigo-600 dark:bg-emerald-300"
                          : "bg-amber-400 dark:bg-amber-300/80"
                      }`}
                    />
                    <span className="truncate max-w-[116px]">{pin.label}</span>
                  </Link>
                );
              })}
            </div>
          </div>
        )}

        {/* Primary Enterprise Navigation Sections */}
        {sectionsData.map(({ section, entries }) => {
          const isSectionCollapsed = !collapsed && !!collapsedSections[section];

          return (
            <div key={section}>
              {!collapsed ? (
                <button
                  type="button"
                  onClick={() => onToggleSection(section)}
                  aria-expanded={!isSectionCollapsed}
                  className="group/sec w-full px-2 mb-1 flex items-center gap-2 text-left focus-visible:outline-none"
                >
                  <span className="text-[10px] font-bold uppercase tracking-[0.12em] text-slate-400 dark:text-emerald-200/45 group-hover/sec:text-slate-600 dark:group-hover/sec:text-emerald-200/75 transition-colors shrink-0">
                    {section}
                  </span>
                  <span className="h-px flex-1 bg-gradient-to-r from-slate-200/80 via-slate-200/30 to-transparent dark:from-emerald-300/[0.10] dark:via-emerald-300/[0.03] dark:to-transparent" />
                  <ChevronRight
                    className={`h-3 w-3 text-slate-300 dark:text-emerald-200/35 group-hover/sec:text-slate-500 dark:group-hover/sec:text-emerald-200/70 transition-transform duration-200 ${
                      isSectionCollapsed ? "" : "rotate-90"
                    }`}
                  />
                </button>
              ) : (
                <div className="mx-auto mb-2 h-px w-5 bg-slate-200/80 dark:bg-emerald-300/[0.12]" />
              )}

              <SmoothAccordion open={!isSectionCollapsed}>
                <nav className="space-y-0.5" aria-label={`${section} navigation`}>
                  {entries.map(
                    ({ item, displayLabel, moduleDef, permittedGroups, totalScreens }) => {
                      const isExactActive = activePath === item.href;
                      const isSectionActive = isActivePath(activePath, item.href);
                      const isDirectSelected =
                        isExactActive ||
                        (!moduleDef && isSectionActive) ||
                        (collapsed && isSectionActive);
                      const isParentOfSelected =
                        !collapsed && !!moduleDef && isSectionActive && !isExactActive;

                      const Icon = item.icon;
                      const badgeCount =
                        item.badgeKey === "devices"
                          ? badges.devices
                          : item.badgeKey === "events"
                          ? badges.events
                          : item.badgeKey === "chat"
                          ? badges.chat
                          : 0;
                      const isExpanded = item.moduleKey
                        ? !!expandedNodes[item.moduleKey]
                        : false;
                      const isPinned = pinnedHrefSet.has(item.href);

                      const handleCollapsedEnter = (
                        e: React.MouseEvent<HTMLElement> | React.FocusEvent<HTMLElement>
                      ) => {
                        if (!collapsed || !onShowFlyout) return;
                        const rect = e.currentTarget.getBoundingClientRect();
                        if (moduleDef && permittedGroups) {
                          onShowFlyout({
                            rect,
                            kind: "module",
                            item,
                            moduleDef,
                            groups: permittedGroups,
                          });
                        } else {
                          onShowFlyout({
                            rect,
                            kind: "tooltip",
                            item,
                            label: displayLabel,
                            description: item.desc,
                            shortcut: item.shortcut,
                            badgeCount,
                          });
                        }
                      };

                      return (
                        <div key={item.href}>
                          <div className="group/row relative flex items-center">
                            <Link
                              ref={isDirectSelected ? activeLinkRef : undefined}
                              href={item.href}
                              prefetch={false}
                              aria-current={isExactActive ? "page" : undefined}
                              onMouseEnter={handleCollapsedEnter}
                              onMouseLeave={collapsed ? onScheduleCloseFlyout : undefined}
                              onFocus={handleCollapsedEnter}
                              onBlur={collapsed ? onScheduleCloseFlyout : undefined}
                              onClick={() => {
                                onSelectHref(item.href, item.moduleKey);
                                if (!moduleDef || collapsed) {
                                  onNavigate?.();
                                }
                              }}
                              className={`group relative flex-1 flex items-center rounded-xl text-[13px] select-none transition-[color,background-color,transform] duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] active:scale-[0.985] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/40 dark:focus-visible:ring-emerald-400/40 ${
                                collapsed
                                  ? "justify-center h-10 w-10 mx-auto"
                                  : moduleDef
                                  ? "gap-2.5 pl-2.5 pr-14 h-[38px]"
                                  : "gap-2.5 pl-2.5 pr-8 h-[38px]"
                              } ${
                                isDirectSelected
                                  ? "text-indigo-700 dark:text-emerald-50 font-semibold"
                                  : isParentOfSelected
                                  ? "text-slate-900 dark:text-emerald-50 font-semibold"
                                  : "text-slate-600 dark:text-emerald-100/72 font-medium hover:text-slate-950 dark:hover:text-emerald-50 hover:bg-slate-100/80 dark:hover:bg-emerald-300/[0.055]"
                              }`}
                            >
                              {/* Gliding Active Pill */}
                              {isDirectSelected && (
                                <motion.span
                                  layoutId={layoutId}
                                  transition={SPRING_NAV_PILL}
                                  className="absolute inset-0 rounded-xl bg-gradient-to-r from-indigo-100/85 via-indigo-50/90 to-sky-50/60 dark:from-[#006A4E]/50 dark:via-emerald-500/20 dark:to-teal-500/[0.10] border border-indigo-200/90 dark:border-emerald-400/35 shadow-[0_2px_8px_-3px_rgba(79,70,229,0.16)] dark:shadow-[0_6px_16px_-6px_rgba(0,106,78,0.5)]"
                                />
                              )}

                              {/* Subtle Parent Context Highlight */}
                              {isParentOfSelected && (
                                <span className="absolute inset-0 rounded-xl bg-slate-100/75 dark:bg-emerald-300/[0.05] border border-slate-200/75 dark:border-emerald-300/[0.11] transition-colors duration-150" />
                              )}

                              {/* Precision Left Accent Indicator */}
                              {(isDirectSelected || isParentOfSelected) && (
                                <span
                                  className={`absolute left-0 top-1/2 -translate-y-1/2 w-[3px] rounded-r-full transition-all ${
                                    isDirectSelected
                                      ? "h-5 bg-indigo-600 dark:bg-emerald-400"
                                      : "h-3.5 bg-indigo-400/75 dark:bg-emerald-400/55"
                                  }`}
                                />
                              )}

                              {/* Clean Stroke Icon (No Heavy Double Box) */}
                              <span className="relative z-10 flex items-center justify-center shrink-0">
                                <Icon
                                  className={`h-[17px] w-[17px] transition-colors duration-150 ${
                                    isDirectSelected || isParentOfSelected
                                      ? "text-indigo-600 dark:text-emerald-300"
                                      : "text-slate-400 dark:text-emerald-200/55 group-hover:text-indigo-600 dark:group-hover:text-emerald-200"
                                  }`}
                                />
                                {collapsed && badgeCount > 0 && (
                                  <span className="absolute -top-1.5 -right-2 min-w-[15px] h-[15px] rounded-full bg-indigo-600 dark:bg-emerald-500 px-1 text-[9px] font-bold text-white flex items-center justify-center tabular-nums ring-2 ring-white dark:ring-[#061511]">
                                    {badgeCount > 9 ? "9+" : badgeCount}
                                  </span>
                                )}
                              </span>

                              {!collapsed && (
                                <>
                                  <span className="relative z-10 flex-1 truncate">
                                    {displayLabel}
                                  </span>

                                  {badgeCount > 0 && (
                                    <span
                                      className={`relative z-10 inline-flex items-center gap-1 rounded-full px-1.5 py-0.5 text-[10px] font-semibold tabular-nums ${
                                        isDirectSelected
                                          ? "bg-indigo-600/[0.14] dark:bg-emerald-400/20 text-indigo-700 dark:text-emerald-200"
                                          : "bg-indigo-50 dark:bg-emerald-500/15 text-indigo-600 dark:text-emerald-200"
                                      }`}
                                    >
                                      <span className="h-1.5 w-1.5 rounded-full bg-indigo-500 dark:bg-emerald-400 animate-pulse" />
                                      {badgeCount}
                                    </span>
                                  )}

                                  {moduleDef && totalScreens > 0 && !badgeCount && (
                                    <span className="relative z-10 rounded-md px-1.5 py-0.5 text-[9.5px] font-mono text-slate-400 dark:text-emerald-200/45 bg-slate-100/80 dark:bg-emerald-300/[0.05] group-hover/row:opacity-0 transition-opacity">
                                      {totalScreens}
                                    </span>
                                  )}
                                </>
                              )}
                            </Link>

                            {/* Quick Pin on non-module top-level items */}
                            {!collapsed && !moduleDef && (
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.preventDefault();
                                  e.stopPropagation();
                                  onTogglePin({
                                    href: item.href,
                                    label: displayLabel,
                                    moduleLabel: item.section,
                                  });
                                }}
                                title={isPinned ? "Unpin" : "Pin to quick access"}
                                aria-label={
                                  isPinned ? `Unpin ${displayLabel}` : `Pin ${displayLabel}`
                                }
                                className={`absolute right-1.5 z-20 h-6 w-6 rounded-md flex items-center justify-center transition-opacity ${
                                  isPinned
                                    ? "opacity-100 text-amber-500 dark:text-amber-400"
                                    : "opacity-0 group-hover/row:opacity-100 focus:opacity-100 text-slate-400 hover:text-amber-500 dark:text-emerald-200/45 dark:hover:text-amber-300"
                                }`}
                              >
                                <Star
                                  className={`h-3 w-3 ${isPinned ? "fill-current" : ""}`}
                                />
                              </button>
                            )}

                            {/* Module Actions: Focus Drill-In + Expand Chevron */}
                            {!collapsed && moduleDef && item.moduleKey && (
                              <div className="absolute right-1 z-20 flex items-center gap-0.5">
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.preventDefault();
                                    e.stopPropagation();
                                    onFocusModule(item.moduleKey!);
                                  }}
                                  title={`Focus ${displayLabel} view`}
                                  aria-label={`Focus ${displayLabel} module view`}
                                  className="h-6 w-6 rounded-md opacity-0 group-hover/row:opacity-100 focus:opacity-100 text-slate-400 dark:text-emerald-200/50 hover:text-indigo-600 dark:hover:text-emerald-200 hover:bg-white/90 dark:hover:bg-emerald-300/[0.12] flex items-center justify-center transition-all active:scale-90"
                                >
                                  <ArrowRight className="h-3 w-3" />
                                </button>
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.preventDefault();
                                    e.stopPropagation();
                                    onToggleNode(item.moduleKey!);
                                  }}
                                  aria-label={`Toggle ${displayLabel} menu`}
                                  aria-expanded={isExpanded}
                                  className={`h-6 w-6 rounded-md flex items-center justify-center transition-all duration-150 active:scale-90 ${
                                    isDirectSelected || isParentOfSelected
                                      ? "text-indigo-600 dark:text-emerald-300 hover:bg-indigo-200/45 dark:hover:bg-emerald-400/20"
                                      : "text-slate-400 dark:text-emerald-200/50 hover:text-slate-700 dark:hover:text-emerald-100 hover:bg-slate-200/65 dark:hover:bg-emerald-300/[0.10]"
                                  }`}
                                >
                                  <ChevronRight
                                    className={`h-3.5 w-3.5 transition-transform duration-200 ${
                                      isExpanded ? "rotate-90" : ""
                                    }`}
                                  />
                                </button>
                              </div>
                            )}
                          </div>

                          {/* Refined Low-Indentation 3-Level ERP Tree */}
                          {!collapsed && moduleDef && permittedGroups && item.moduleKey && (
                            <SmoothAccordion open={isExpanded}>
                              <div
                                className={`mt-1 ml-[13px] pl-2.5 border-l space-y-0.5 py-0.5 transition-colors duration-200 ${
                                  isParentOfSelected
                                    ? "border-indigo-300/90 dark:border-emerald-400/40"
                                    : "border-slate-200/80 dark:border-emerald-300/[0.10]"
                                }`}
                              >
                                {permittedGroups.map((group) => {
                                  const groupKey = `${item.moduleKey}:${group.key}`;
                                  const groupOpen = !!expandedNodes[groupKey];
                                  const GroupIcon = getGroupIcon(group.key);
                                  const groupHasActive =
                                    group.key === "forms"
                                      ? activePath.startsWith(`${item.href}/forms/`)
                                      : group.key === "reports"
                                      ? activePath.startsWith(`${item.href}/reports/`)
                                      : Boolean(group.items?.some((s) => s.href === activePath));

                                  const groupItemCount =
                                    (group.items?.length ?? 0) +
                                    (group.subGroups?.reduce(
                                      (acc, sub) => acc + sub.items.length,
                                      0
                                    ) ?? 0);

                                  return (
                                    <div key={group.key}>
                                      <button
                                        type="button"
                                        onClick={() => onToggleNode(groupKey)}
                                        aria-expanded={groupOpen}
                                        className={`w-full flex items-center justify-between gap-2 rounded-lg px-2 py-1.5 text-[11.5px] font-semibold select-none transition-colors active:scale-[0.985] ${
                                          groupHasActive
                                            ? "bg-indigo-50/70 dark:bg-emerald-400/[0.09] text-indigo-700 dark:text-emerald-200"
                                            : "text-slate-600 dark:text-emerald-100/75 hover:bg-slate-100/80 dark:hover:bg-emerald-300/[0.055]"
                                        }`}
                                      >
                                        <span className="flex items-center gap-1.5 min-w-0">
                                          <GroupIcon
                                            className={`h-3.5 w-3.5 shrink-0 ${
                                              groupHasActive
                                                ? "text-indigo-600 dark:text-emerald-300"
                                                : "text-slate-400 dark:text-emerald-300/60"
                                            }`}
                                          />
                                          <span className="truncate">{group.label}</span>
                                        </span>
                                        <span className="flex items-center gap-1 shrink-0">
                                          <span className="text-[9.5px] font-mono text-slate-400 dark:text-emerald-200/45">
                                            {groupItemCount}
                                          </span>
                                          <ChevronRight
                                            className={`h-3 w-3 transition-transform duration-200 ${
                                              groupHasActive
                                                ? "text-indigo-500 dark:text-emerald-300"
                                                : "text-slate-400 dark:text-emerald-200/45"
                                            } ${groupOpen ? "rotate-90" : ""}`}
                                          />
                                        </span>
                                      </button>

                                      {/* Level 2 -> SubGroups (Setup / Transaction) with Compact Indentation */}
                                      {group.subGroups && (
                                        <SmoothAccordion open={groupOpen}>
                                          <div
                                            className={`mt-0.5 ml-1.5 pl-2 border-l space-y-1 py-0.5 ${
                                              groupHasActive
                                                ? "border-indigo-200/90 dark:border-emerald-400/30"
                                                : "border-slate-200/65 dark:border-emerald-300/[0.08]"
                                            }`}
                                          >
                                            {group.subGroups.map((sub) => {
                                              const subKey = `${item.moduleKey}:${sub.key}`;
                                              const subOpen = !!expandedNodes[subKey];
                                              const SubIcon = getSubGroupIcon(sub.key);
                                              const subHasActive = activePath.startsWith(
                                                `${item.href}/forms/${sub.key}/`
                                              );

                                              return (
                                                <div key={sub.key}>
                                                  <button
                                                    type="button"
                                                    onClick={() => onToggleNode(subKey)}
                                                    aria-expanded={subOpen}
                                                    className={`w-full flex items-center justify-between gap-1.5 rounded-md px-1.5 py-1 text-[10.5px] font-bold uppercase tracking-[0.07em] select-none transition-colors ${
                                                      subHasActive
                                                        ? "text-indigo-700 dark:text-emerald-200"
                                                        : "text-slate-400 dark:text-emerald-200/50 hover:text-slate-700 dark:hover:text-emerald-100"
                                                    }`}
                                                  >
                                                    <span className="flex items-center gap-1.5 min-w-0">
                                                      <SubIcon
                                                        className={`h-3 w-3 shrink-0 ${
                                                          subHasActive
                                                            ? "text-indigo-600 dark:text-emerald-300"
                                                            : "text-slate-400 dark:text-emerald-300/55"
                                                        }`}
                                                      />
                                                      <span className="truncate">{sub.label}</span>
                                                    </span>
                                                    <span className="flex items-center gap-1 shrink-0">
                                                      <span className="font-mono text-[9px] opacity-75">
                                                        {sub.items.length}
                                                      </span>
                                                      <ChevronRight
                                                        className={`h-2.5 w-2.5 transition-transform duration-200 ${
                                                          subOpen ? "rotate-90" : ""
                                                        }`}
                                                      />
                                                    </span>
                                                  </button>

                                                  {/* Level 3 -> Full-Width Leaf Screens */}
                                                  <SmoothAccordion open={subOpen}>
                                                    <div className="mt-0.5 space-y-0.5">
                                                      {sub.items.map((screen) => (
                                                        <LeafScreenRow
                                                          key={screen.href}
                                                          screen={screen}
                                                          moduleShortLabel={moduleDef.shortLabel}
                                                          activePath={activePath}
                                                          layoutId={layoutId}
                                                          showInlineTCode={showInlineTCode}
                                                          isPinned={pinnedHrefSet.has(screen.href)}
                                                          activeLinkRef={activeLinkRef}
                                                          onSelectHref={onSelectHref}
                                                          onTogglePin={onTogglePin}
                                                          onNavigate={onNavigate}
                                                        />
                                                      ))}
                                                    </div>
                                                  </SmoothAccordion>
                                                </div>
                                              );
                                            })}
                                          </div>
                                        </SmoothAccordion>
                                      )}

                                      {/* Level 2 -> Direct Items (Reports & UAC Pillars) */}
                                      {group.items && (
                                        <SmoothAccordion open={groupOpen}>
                                          <div
                                            className={`mt-0.5 ml-1.5 pl-2 border-l space-y-0.5 py-0.5 ${
                                              groupHasActive
                                                ? "border-indigo-200/90 dark:border-emerald-400/30"
                                                : "border-slate-200/65 dark:border-emerald-300/[0.08]"
                                            }`}
                                          >
                                            {group.items.map((screen) => (
                                              <LeafScreenRow
                                                key={screen.href}
                                                screen={screen}
                                                moduleShortLabel={moduleDef.shortLabel}
                                                activePath={activePath}
                                                layoutId={layoutId}
                                                showInlineTCode={showInlineTCode}
                                                isPinned={pinnedHrefSet.has(screen.href)}
                                                activeLinkRef={activeLinkRef}
                                                onSelectHref={onSelectHref}
                                                onTogglePin={onTogglePin}
                                                onNavigate={onNavigate}
                                              />
                                            ))}
                                          </div>
                                        </SmoothAccordion>
                                      )}
                                    </div>
                                  );
                                })}
                              </div>
                            </SmoothAccordion>
                          )}
                        </div>
                      );
                    }
                  )}
                </nav>
              </SmoothAccordion>
            </div>
          );
        })}
      </div>
    </LayoutGroup>
  );
});
