"use client";

import React, {
  memo,
  useCallback,
  useDeferredValue,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AnimatePresence, LayoutGroup, motion } from "framer-motion";
import {
  Building2,
  ChevronDown,
  ChevronRight,
  ChevronsDownUp,
  ChevronsUpDown,
  FileBarChart2,
  FileSpreadsheet,
  FolderCog,
  FolderOpen,
  Keyboard,
  LogOut,
  PanelLeft,
  PanelLeftOpen,
  Search,
  SlidersHorizontal,
  Sparkles,
  X,
} from "lucide-react";
import { isActivePath, NAV_ITEMS, NAV_SECTIONS } from "@/config/navigation";
import {
  APPLE_BACKDROP_VARIANTS,
  APPLE_EASE,
  APPLE_POPOVER_VARIANTS,
  APPLE_SHEET_SPRING,
  SPRING_NAV_PILL,
} from "@/config/motion";
import { ERP_MODULES, ERP_MODULE_MAP } from "@/modules/shared/registry";
import type { ErpMenuGroup, ErpModuleDefinition } from "@/modules/shared/types";
import { useRealtime } from "@/providers/RealtimeProvider";
import type { UserProfile, WorkspaceStats } from "@/types";

interface SidebarProps {
  pathname: string;
  collapsed: boolean;
  mobileOpen: boolean;
  user: UserProfile | null;
  stats: WorkspaceStats;
  onToggleCollapsed: () => void;
  onCloseMobile: () => void;
  onOpenShortcuts: () => void;
  onLogout: () => void;
}

function getAllTreeNodeKeys(): string[] {
  const keys: string[] = [];
  for (const mod of ERP_MODULES) {
    keys.push(mod.key);
    for (const group of mod.groups) {
      keys.push(`${mod.key}:${group.key}`);
      if (group.subGroups) {
        for (const sub of group.subGroups) {
          keys.push(`${mod.key}:${sub.key}`);
        }
      }
    }
  }
  return keys;
}

const ALL_TREE_NODE_KEYS = getAllTreeNodeKeys();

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

function CollapsedModuleFlyout({
  moduleDef,
  activePath,
  onSelectHref,
}: {
  moduleDef: ErpModuleDefinition;
  activePath: string;
  onSelectHref: (href: string) => void;
}) {
  const Icon = moduleDef.icon;

  return (
    <div
      className="pointer-events-none opacity-0 translate-x-1 scale-[0.98] group-hover/rail:pointer-events-auto group-hover/rail:opacity-100 group-hover/rail:translate-x-0 group-hover/rail:scale-100 group-focus-within/rail:pointer-events-auto group-focus-within/rail:opacity-100 group-focus-within/rail:translate-x-0 group-focus-within/rail:scale-100 transition-all duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] absolute left-full top-0 pl-3 z-50"
    >
      <div className="w-[264px] rounded-2xl glass-elevated overflow-hidden shadow-[0_22px_56px_-14px_rgba(15,23,42,0.22)] dark:shadow-[0_26px_64px_-14px_rgba(0,0,0,0.88)]">
        <div className="top-sheen" />
        <Link
          href={moduleDef.href}
          onClick={() => onSelectHref(moduleDef.href)}
          className="flex items-center justify-between gap-2.5 px-3.5 py-2.5 border-b border-slate-200/75 dark:border-emerald-300/[0.10] bg-slate-50/75 dark:bg-emerald-300/[0.04] hover:bg-indigo-50/60 dark:hover:bg-emerald-500/10 transition-colors"
        >
          <span className="flex items-center gap-2 min-w-0">
            <span
              className={`h-7 w-7 rounded-lg border flex items-center justify-center shrink-0 ${moduleDef.accentWrap}`}
            >
              <Icon className="h-3.5 w-3.5" />
            </span>
            <span className="min-w-0">
              <span className="block text-[12.5px] font-bold text-slate-900 dark:text-emerald-50 truncate">
                {moduleDef.label}
              </span>
              <span className="block text-[10px] text-slate-400 dark:text-emerald-200/55 truncate">
                {moduleDef.tagline}
              </span>
            </span>
          </span>
          <kbd className="kbd-chip shrink-0">{moduleDef.shortcut}</kbd>
        </Link>

        <div className="p-2 max-h-[68vh] overflow-y-auto sidebar-scroll space-y-2.5">
          {moduleDef.groups.map((group) => (
            <div key={group.key} className="space-y-1">
              <div className="px-2 flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.09em] text-slate-400 dark:text-emerald-200/50">
                {group.key === "forms" ? (
                  <FolderOpen className="h-3 w-3 text-indigo-500/80 dark:text-emerald-300/75" />
                ) : (
                  <FileBarChart2 className="h-3 w-3 text-indigo-500/80 dark:text-emerald-300/75" />
                )}
                <span>{group.label}</span>
              </div>

              {group.subGroups &&
                group.subGroups.map((sub) => (
                  <div key={sub.key} className="pl-2 space-y-0.5">
                    <div className="px-2 py-0.5 flex items-center justify-between text-[10.5px] font-semibold text-slate-500 dark:text-emerald-200/65">
                      <span className="inline-flex items-center gap-1.5">
                        {sub.key === "setup" ? (
                          <FolderCog className="h-3 w-3 opacity-75" />
                        ) : (
                          <FileSpreadsheet className="h-3 w-3 opacity-75" />
                        )}
                        {sub.label}
                      </span>
                      <span className="font-mono text-[9.5px] opacity-65">
                        {sub.items.length}
                      </span>
                    </div>
                    {sub.items.length === 0 ? (
                      <div className="px-2.5 py-1 text-[10.5px] italic text-slate-400 dark:text-emerald-200/40">
                        No items yet
                      </div>
                    ) : (
                      sub.items.map((screen) => {
                        const active = activePath === screen.href;
                        return (
                          <Link
                            key={screen.href}
                            href={screen.href}
                            onClick={() => onSelectHref(screen.href)}
                            className={`flex items-center gap-2 rounded-lg px-2.5 py-1.5 text-[11.5px] transition-colors ${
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
                            <span className="truncate">{screen.label}</span>
                          </Link>
                        );
                      })
                    )}
                  </div>
                ))}

              {group.items && (
                <div className="pl-2 space-y-0.5">
                  {group.items.length === 0 ? (
                    <div className="px-2.5 py-1 text-[10.5px] italic text-slate-400 dark:text-emerald-200/40">
                      No reports yet
                    </div>
                  ) : (
                    group.items.map((screen) => {
                      const active = activePath === screen.href;
                      return (
                        <Link
                          key={screen.href}
                          href={screen.href}
                          onClick={() => onSelectHref(screen.href)}
                          className={`flex items-center gap-2 rounded-lg px-2.5 py-1.5 text-[11.5px] transition-colors ${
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
                          <span className="truncate">{screen.label}</span>
                        </Link>
                      );
                    })
                  )}
                </div>
              )}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

interface SidebarNavListProps {
  activePath: string;
  collapsed: boolean;
  badges: { devices: number; events: number; chat: number };
  layoutId: string;
  searchQuery: string;
  expandedNodes: Record<string, boolean>;
  scrollContainerRef?: React.RefObject<HTMLDivElement | null>;
  onToggleNode: (key: string) => void;
  onSelectHref: (href: string, moduleKey?: string) => void;
  onOpenShortcuts: () => void;
  onNavigate?: () => void;
}

const SidebarNavList = memo(function SidebarNavList({
  activePath,
  collapsed,
  badges,
  layoutId,
  searchQuery,
  expandedNodes,
  scrollContainerRef,
  onToggleNode,
  onSelectHref,
  onOpenShortcuts,
  onNavigate,
}: SidebarNavListProps) {
  const activeLinkRef = useRef<HTMLAnchorElement | null>(null);
  const deferredQuery = useDeferredValue(searchQuery);
  const q = deferredQuery.trim().toLowerCase();
  const isSearching = q.length > 0;

  // Gently scroll active link into view ONLY if it sits outside the visible scroll viewport
  useEffect(() => {
    if (collapsed) return;
    const timer = setTimeout(() => {
      const el = activeLinkRef.current;
      if (!el) return;
      const container = scrollContainerRef?.current;
      if (container) {
        const elRect = el.getBoundingClientRect();
        const containerRect = container.getBoundingClientRect();
        const margin = 24;
        const isVisible =
          elRect.top >= containerRect.top + margin &&
          elRect.bottom <= containerRect.bottom - margin;
        if (isVisible) return;
      }
      el.scrollIntoView({
        block: "nearest",
        behavior: "smooth",
      });
    }, 270);
    return () => clearTimeout(timer);
  }, [activePath, collapsed, scrollContainerRef]);

  const { sectionsData, totalVisibleItems } = useMemo(() => {
    let total = 0;

    const sections = NAV_SECTIONS.map((section) => {
      const items = NAV_ITEMS.filter((item) => item.section === section);

      const visibleEntries = items
        .map((item) => {
          const moduleDef = item.moduleKey ? ERP_MODULE_MAP[item.moduleKey] : undefined;
          const itemMatches =
            !isSearching ||
            item.label.toLowerCase().includes(q) ||
            item.desc.toLowerCase().includes(q);

          if (!moduleDef) {
            return itemMatches
              ? { item, moduleDef: undefined, filteredGroups: undefined }
              : null;
          }

          if (!isSearching) {
            return { item, moduleDef, filteredGroups: moduleDef.groups };
          }

          const filteredGroups: ErpMenuGroup[] = moduleDef.groups
            .map((group) => {
              const groupMatches = group.label.toLowerCase().includes(q);
              if (group.subGroups) {
                const filteredSubs = group.subGroups
                  .map((sub) => {
                    const subMatches = sub.label.toLowerCase().includes(q);
                    const matchedItems =
                      itemMatches || groupMatches || subMatches
                        ? sub.items
                        : sub.items.filter(
                            (s) =>
                              s.label.toLowerCase().includes(q) ||
                              s.code.toLowerCase().includes(q) ||
                              s.description.toLowerCase().includes(q)
                          );
                    return matchedItems.length > 0 ? { ...sub, items: matchedItems } : null;
                  })
                  .filter((s): s is NonNullable<typeof s> => s !== null);

                return filteredSubs.length > 0 ? { ...group, subGroups: filteredSubs } : null;
              }

              if (group.items) {
                const matchedItems =
                  itemMatches || groupMatches
                    ? group.items
                    : group.items.filter(
                        (s) =>
                          s.label.toLowerCase().includes(q) ||
                          s.code.toLowerCase().includes(q) ||
                          s.description.toLowerCase().includes(q)
                      );
                return matchedItems.length > 0 ? { ...group, items: matchedItems } : null;
              }

              return null;
            })
            .filter((g): g is NonNullable<typeof g> => g !== null);

          if (itemMatches || filteredGroups.length > 0) {
            return {
              item,
              moduleDef,
              filteredGroups: filteredGroups.length > 0 ? filteredGroups : moduleDef.groups,
            };
          }

          return null;
        })
        .filter((entry): entry is NonNullable<typeof entry> => entry !== null);

      const showShortcuts =
        section === "System" &&
        (!isSearching ||
          "keyboard shortcuts".includes(q) ||
          "hotkeys".includes(q) ||
          q === "?");

      total += visibleEntries.length + (showShortcuts ? 1 : 0);
      return { section, visibleEntries, showShortcuts };
    }).filter((s) => s.visibleEntries.length > 0 || s.showShortcuts);

    return { sectionsData: sections, totalVisibleItems: total };
  }, [isSearching, q]);

  if (isSearching && totalVisibleItems === 0) {
    return (
      <div className="px-3 py-8 text-center text-xs text-slate-400 dark:text-emerald-200/55">
        No menu items match &ldquo;{searchQuery}&rdquo;
      </div>
    );
  }

  return (
    <LayoutGroup id={layoutId}>
      <div className="space-y-5">
        {sectionsData.map(({ section, visibleEntries, showShortcuts }) => (
          <div key={section}>
            {!collapsed ? (
              <div className="px-2.5 mb-2 flex items-center gap-2">
                <span className="text-[10px] font-bold uppercase tracking-[0.12em] text-slate-400/90 dark:text-emerald-200/45 shrink-0">
                  {section}
                </span>
                <span className="h-px flex-1 bg-gradient-to-r from-slate-200/80 via-slate-200/40 to-transparent dark:from-emerald-300/[0.12] dark:via-emerald-300/[0.05] dark:to-transparent" />
              </div>
            ) : (
              <div className="mx-auto mb-2.5 h-px w-6 bg-slate-200/80 dark:bg-emerald-300/[0.12]" />
            )}

            <nav className="space-y-1">
              {visibleEntries.map(({ item, moduleDef, filteredGroups }) => {
                const isExactActive = activePath === item.href;
                const isSectionActive = isActivePath(activePath, item.href);
                const isDirectSelected =
                  isExactActive || (!moduleDef && isSectionActive) || (collapsed && isSectionActive);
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
                  ? isSearching || !!expandedNodes[item.moduleKey]
                  : false;

                return (
                  <div key={item.href} className={collapsed ? "relative group/rail" : ""}>
                    <div className="relative flex items-center">
                      <Link
                        ref={isDirectSelected ? activeLinkRef : undefined}
                        href={item.href}
                        onClick={() => {
                          onSelectHref(item.href, item.moduleKey);
                          if (!moduleDef || collapsed) {
                            onNavigate?.();
                          }
                        }}
                        className={`group relative flex-1 flex items-center rounded-xl text-[13px] select-none transition-[color,background-color,transform] duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] active:scale-[0.985] ${
                          collapsed
                            ? "justify-center h-10 w-10 mx-auto"
                            : moduleDef
                            ? "gap-2.5 pl-2.5 pr-9 h-[42px]"
                            : "gap-2.5 px-2.5 h-[42px]"
                        } ${
                          isDirectSelected
                            ? "text-brand-700 dark:text-emerald-50 font-semibold"
                            : isParentOfSelected
                            ? "text-slate-900 dark:text-emerald-100 font-semibold"
                            : "text-slate-600 dark:text-emerald-100/70 font-medium hover:text-slate-950 dark:hover:text-emerald-50 hover:bg-slate-100/85 dark:hover:bg-emerald-300/[0.06]"
                        }`}
                      >
                        {/* Gliding Active Pill */}
                        {isDirectSelected && (
                          <motion.span
                            layoutId={layoutId}
                            transition={SPRING_NAV_PILL}
                            className="absolute inset-0 rounded-xl bg-gradient-to-r from-brand-100/85 via-brand-50/95 to-sky-50/75 dark:from-[#006A4E]/50 dark:via-emerald-500/20 dark:to-teal-500/[0.12] border border-brand-200/95 dark:border-emerald-400/35 shadow-[0_2px_10px_-3px_rgba(79,70,229,0.16)] dark:shadow-[0_6px_18px_-6px_rgba(0,106,78,0.55)]"
                          />
                        )}

                        {/* Subtle Parent Highlight when a Nested Child Screen is Active */}
                        {isParentOfSelected && (
                          <span className="absolute inset-0 rounded-xl bg-slate-100/85 dark:bg-emerald-300/[0.06] border border-slate-200/85 dark:border-emerald-300/[0.14] transition-colors duration-200" />
                        )}

                        {/* Active Left Indicator Accent */}
                        {!collapsed && (isDirectSelected || isParentOfSelected) && (
                          <span
                            className={`relative z-10 h-5 w-[3px] -ml-1 rounded-full shrink-0 transition-all duration-200 ${
                              isDirectSelected
                                ? "bg-gradient-to-b from-brand-600 to-sky-500 dark:from-emerald-300 dark:to-teal-300"
                                : "bg-brand-400/70 dark:bg-emerald-400/50"
                            }`}
                          />
                        )}

                        {/* Icon Badge Container */}
                        <span
                          className={`relative z-10 flex items-center justify-center rounded-lg shrink-0 transition-all duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                            collapsed ? "h-8 w-8" : "h-7 w-7"
                          } ${
                            isDirectSelected
                              ? "bg-white dark:bg-emerald-500/25 text-brand-600 dark:text-emerald-300 border border-brand-200/85 dark:border-emerald-400/35 shadow-xs"
                              : isParentOfSelected
                              ? "bg-brand-50 dark:bg-emerald-500/15 text-brand-600 dark:text-emerald-300 border border-brand-200/75 dark:border-emerald-400/25"
                              : "bg-slate-100/85 dark:bg-emerald-300/[0.06] text-slate-500 dark:text-emerald-200/60 group-hover:bg-white dark:group-hover:bg-emerald-300/[0.12] group-hover:text-brand-600 dark:group-hover:text-emerald-200 group-hover:shadow-xs group-hover:scale-[1.04]"
                          }`}
                        >
                          <Icon className="h-[15px] w-[15px]" />
                        </span>

                        {!collapsed && (
                          <>
                            <span className="relative z-10 flex-1 truncate">{item.label}</span>
                            {badgeCount > 0 && (
                              <span
                                className={`relative z-10 rounded-full px-1.5 py-0.5 text-[10px] font-semibold tabular-nums transition-colors duration-200 ${
                                  isDirectSelected
                                    ? "bg-brand-600/[0.12] dark:bg-emerald-400/20 text-brand-700 dark:text-emerald-200"
                                    : isParentOfSelected
                                    ? "bg-slate-200/80 dark:bg-emerald-400/15 text-slate-700 dark:text-emerald-200"
                                    : "bg-slate-100 dark:bg-emerald-300/[0.09] text-slate-500 dark:text-emerald-200/70"
                                }`}
                              >
                                {badgeCount}
                              </span>
                            )}
                          </>
                        )}

                        {/* Compact Tooltip for standard non-module items in collapsed mode */}
                        {collapsed && !moduleDef && (
                          <span className="pointer-events-none absolute left-full ml-3 z-50 whitespace-nowrap rounded-xl bg-slate-900 dark:bg-emerald-50 px-2.5 py-1.5 text-xs font-medium text-white dark:text-[#04120e] opacity-0 -translate-x-1 group-hover:opacity-100 group-hover:translate-x-0 transition-all duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] shadow-xl flex items-center gap-2">
                            <span>{item.label}</span>
                            <span className="text-[10px] font-mono opacity-60">
                              {item.shortcut}
                            </span>
                          </span>
                        )}
                      </Link>

                      {!collapsed && moduleDef && item.moduleKey && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.preventDefault();
                            e.stopPropagation();
                            onToggleNode(item.moduleKey!);
                          }}
                          aria-label={`Toggle ${item.label} menu`}
                          aria-expanded={isExpanded}
                          className={`absolute right-1.5 z-20 h-7 w-7 rounded-lg flex items-center justify-center transition-all duration-200 active:scale-90 ${
                            isDirectSelected
                              ? "text-brand-600 dark:text-emerald-200 hover:bg-brand-200/50 dark:hover:bg-emerald-400/20"
                              : isParentOfSelected
                              ? "text-brand-600 dark:text-emerald-300 hover:bg-slate-200/80 dark:hover:bg-emerald-400/15"
                              : "text-slate-400 dark:text-emerald-200/55 hover:text-slate-700 dark:hover:text-emerald-100 hover:bg-slate-200/65 dark:hover:bg-emerald-300/[0.10]"
                          }`}
                        >
                          <ChevronRight
                            className={`h-3.5 w-3.5 transition-transform duration-250 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                              isExpanded ? "rotate-90" : ""
                            }`}
                          />
                        </button>
                      )}
                    </div>

                    {/* Collapsed Hover Flyout for ERP Modules */}
                    {collapsed && moduleDef && (
                      <CollapsedModuleFlyout
                        moduleDef={moduleDef}
                        activePath={activePath}
                        onSelectHref={(href) => {
                          onSelectHref(href);
                          onNavigate?.();
                        }}
                      />
                    )}

                    {/* Silky CSS-Grid 3-Level ERP Module Tree */}
                    {!collapsed && moduleDef && filteredGroups && item.moduleKey && (
                      <SmoothAccordion open={isExpanded}>
                        <div
                          className={`mt-1.5 ml-[19px] pl-3 border-l-2 space-y-1 py-0.5 transition-colors duration-200 ${
                            isParentOfSelected
                              ? "border-indigo-300/85 dark:border-emerald-400/40"
                              : "border-slate-200/85 dark:border-emerald-300/[0.12]"
                          }`}
                        >
                          {filteredGroups.map((group) => {
                            const groupKey = `${item.moduleKey}:${group.key}`;
                            const groupOpen = isSearching || !!expandedNodes[groupKey];
                            const GroupIcon =
                              group.key === "forms" ? FolderOpen : FileBarChart2;
                            const groupHasActive =
                              group.key === "forms"
                                ? activePath.startsWith(`${item.href}/forms/`)
                                : activePath.startsWith(`${item.href}/reports/`);

                            return (
                              <div key={group.key}>
                                <button
                                  type="button"
                                  onClick={() => onToggleNode(groupKey)}
                                  aria-expanded={groupOpen}
                                  className={`w-full flex items-center justify-between gap-2 rounded-lg px-2 py-1.5 text-[12px] font-semibold select-none transition-all duration-200 active:scale-[0.985] ${
                                    groupHasActive
                                      ? "bg-gradient-to-r from-indigo-50/70 via-indigo-50/35 to-transparent dark:from-emerald-400/[0.09] dark:via-emerald-500/[0.04] dark:to-transparent text-indigo-700 dark:text-emerald-200 hover:bg-indigo-50/50 dark:hover:bg-emerald-300/[0.05]"
                                      : "text-slate-600 dark:text-emerald-100/80 hover:bg-slate-100/80 dark:hover:bg-emerald-300/[0.06]"
                                  }`}
                                >
                                  <span className="flex items-center gap-2 min-w-0">
                                    <GroupIcon
                                      className={`h-3.5 w-3.5 shrink-0 transition-colors duration-200 ${
                                        groupHasActive
                                          ? "text-indigo-600 dark:text-emerald-300"
                                          : "text-indigo-500/75 dark:text-emerald-300/75"
                                      }`}
                                    />
                                    <span className="truncate">{group.label}</span>
                                  </span>
                                  <ChevronRight
                                    className={`h-3 w-3 transition-transform duration-250 ease-[cubic-bezier(0.22,1,0.36,1)] shrink-0 ${
                                      groupHasActive
                                        ? "text-indigo-500 dark:text-emerald-300"
                                        : "text-slate-400 dark:text-emerald-200/50"
                                    } ${groupOpen ? "rotate-90" : ""}`}
                                  />
                                </button>

                                {/* Level 2 -> SubGroups (Setup / Transaction) */}
                                {group.subGroups && (
                                  <SmoothAccordion open={groupOpen}>
                                    <div
                                      className={`mt-1 ml-2.5 pl-2.5 border-l space-y-1 transition-colors duration-200 ${
                                        groupHasActive
                                          ? "border-indigo-200/90 dark:border-emerald-400/30"
                                          : "border-slate-200/75 dark:border-emerald-300/[0.10]"
                                      }`}
                                    >
                                      {group.subGroups.map((sub) => {
                                        const subKey = `${item.moduleKey}:${sub.key}`;
                                        const subOpen = isSearching || !!expandedNodes[subKey];
                                        const SubIcon =
                                          sub.key === "setup" ? FolderCog : FileSpreadsheet;
                                        const subHasActive = activePath.startsWith(
                                          `${item.href}/forms/${sub.key}/`
                                        );

                                        return (
                                          <div key={sub.key}>
                                            <button
                                              type="button"
                                              onClick={() => onToggleNode(subKey)}
                                              aria-expanded={subOpen}
                                              className={`w-full flex items-center justify-between gap-1.5 rounded-lg px-2 py-1.5 text-[11.5px] font-semibold select-none transition-all duration-200 active:scale-[0.985] ${
                                                subHasActive
                                                  ? "bg-gradient-to-r from-indigo-50/80 via-indigo-50/45 to-transparent dark:from-emerald-400/[0.12] dark:via-emerald-500/[0.06] dark:to-transparent text-indigo-700 dark:text-emerald-200 hover:bg-indigo-50/50 dark:hover:bg-emerald-300/[0.05]"
                                                  : "text-slate-600 dark:text-emerald-100/75 hover:bg-slate-100/75 dark:hover:bg-emerald-300/[0.05]"
                                              }`}
                                            >
                                              <span className="flex items-center gap-1.5 min-w-0">
                                                <SubIcon
                                                  className={`h-3 w-3 shrink-0 transition-colors duration-200 ${
                                                    subHasActive
                                                      ? "text-indigo-600 dark:text-emerald-300"
                                                      : "text-slate-400 dark:text-emerald-300/70"
                                                  }`}
                                                />
                                                <span className="truncate">{sub.label}</span>
                                              </span>
                                              <span className="flex items-center gap-1 shrink-0">
                                                <span
                                                  className={`rounded-md px-1.5 py-0.5 text-[9.5px] font-mono leading-none transition-colors duration-200 ${
                                                    subHasActive
                                                      ? "bg-indigo-100/90 dark:bg-emerald-400/20 text-indigo-700 dark:text-emerald-200"
                                                      : "bg-slate-100 dark:bg-emerald-300/[0.07] text-slate-500 dark:text-emerald-200/55"
                                                  }`}
                                                >
                                                  {sub.items.length}
                                                </span>
                                                <ChevronRight
                                                  className={`h-3 w-3 text-slate-400 dark:text-emerald-200/45 transition-transform duration-250 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                                                    subOpen ? "rotate-90" : ""
                                                  }`}
                                                />
                                              </span>
                                            </button>

                                            {/* Level 3 -> Leaf Screens */}
                                            <SmoothAccordion open={subOpen}>
                                              <div
                                                className={`mt-1 ml-2 pl-2 border-l space-y-0.5 transition-colors duration-200 ${
                                                  subHasActive
                                                    ? "border-indigo-200/90 dark:border-emerald-400/30"
                                                    : "border-slate-200/65 dark:border-emerald-300/[0.08]"
                                                }`}
                                              >
                                                {sub.items.length === 0 ? (
                                                  <div className="px-2.5 py-1.5 text-[11px] italic text-slate-400 dark:text-emerald-200/45 select-none">
                                                    No items yet
                                                  </div>
                                                ) : (
                                                  sub.items.map((screen) => {
                                                    const screenActive =
                                                      activePath === screen.href;
                                                    return (
                                                      <Link
                                                        key={screen.href}
                                                        ref={
                                                          screenActive
                                                            ? activeLinkRef
                                                            : undefined
                                                        }
                                                        href={screen.href}
                                                        onClick={() => {
                                                          onSelectHref(screen.href);
                                                          onNavigate?.();
                                                        }}
                                                        title={screen.label}
                                                        className={`group/leaf relative flex items-center gap-2 rounded-lg px-2.5 py-1.5 text-[11.5px] select-none transition-[color,background-color,transform] duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] active:scale-[0.985] ${
                                                          screenActive
                                                            ? "text-brand-700 dark:text-emerald-50 font-semibold"
                                                            : "text-slate-600 dark:text-emerald-200/65 hover:text-slate-950 dark:hover:text-emerald-50 hover:bg-brand-50/75 dark:hover:bg-emerald-300/[0.07] hover:translate-x-0.5"
                                                        }`}
                                                      >
                                                        {screenActive && (
                                                          <motion.span
                                                            layoutId={layoutId}
                                                            transition={SPRING_NAV_PILL}
                                                            className="absolute inset-0 rounded-lg bg-gradient-to-r from-brand-100/90 via-brand-50 to-sky-50/80 dark:from-[#006A4E]/55 dark:via-emerald-500/25 dark:to-teal-500/15 border border-brand-200/95 dark:border-emerald-400/40 shadow-[0_2px_10px_-3px_rgba(79,70,229,0.16)] dark:shadow-[0_4px_14px_-4px_rgba(0,106,78,0.55)]"
                                                          />
                                                        )}
                                                        <span
                                                          className={`relative z-10 h-1.5 w-1.5 rounded-full shrink-0 transition-all duration-200 ${
                                                            screenActive
                                                              ? "bg-brand-600 dark:bg-emerald-300 ring-2 ring-brand-500/25 dark:ring-emerald-300/25 scale-110"
                                                              : "bg-slate-300 dark:bg-emerald-300/30 group-hover/leaf:bg-brand-500 dark:group-hover/leaf:bg-emerald-300"
                                                          }`}
                                                        />
                                                        <span className="relative z-10 truncate flex-1">
                                                          {screen.label}
                                                        </span>
                                                        {screenActive && (
                                                          <ChevronRight className="relative z-10 h-3 w-3 text-brand-600 dark:text-emerald-300 shrink-0" />
                                                        )}
                                                      </Link>
                                                    );
                                                  })
                                                )}
                                              </div>
                                            </SmoothAccordion>
                                          </div>
                                        );
                                      })}
                                    </div>
                                  </SmoothAccordion>
                                )}

                                {/* Level 2 -> Direct Report Items */}
                                {group.items && (
                                  <SmoothAccordion open={groupOpen}>
                                    <div
                                      className={`mt-1 ml-2.5 pl-2.5 border-l space-y-0.5 transition-colors duration-200 ${
                                        groupHasActive
                                          ? "border-indigo-200/90 dark:border-emerald-400/30"
                                          : "border-slate-200/75 dark:border-emerald-300/[0.10]"
                                      }`}
                                    >
                                      {group.items.length === 0 ? (
                                        <div className="px-2.5 py-1.5 text-[11px] italic text-slate-400 dark:text-emerald-200/45 select-none">
                                          No reports yet
                                        </div>
                                      ) : (
                                        group.items.map((screen) => {
                                          const screenActive = activePath === screen.href;
                                          return (
                                            <Link
                                              key={screen.href}
                                              ref={screenActive ? activeLinkRef : undefined}
                                              href={screen.href}
                                              onClick={() => {
                                                onSelectHref(screen.href);
                                                onNavigate?.();
                                              }}
                                              title={screen.label}
                                              className={`group/leaf relative flex items-center gap-2 rounded-lg px-2.5 py-1.5 text-[11.5px] select-none transition-[color,background-color,transform] duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] active:scale-[0.985] ${
                                                screenActive
                                                  ? "text-brand-700 dark:text-emerald-50 font-semibold"
                                                  : "text-slate-600 dark:text-emerald-200/65 hover:text-slate-950 dark:hover:text-emerald-50 hover:bg-brand-50/75 dark:hover:bg-emerald-300/[0.07] hover:translate-x-0.5"
                                              }`}
                                            >
                                              {screenActive && (
                                                <motion.span
                                                  layoutId={layoutId}
                                                  transition={SPRING_NAV_PILL}
                                                  className="absolute inset-0 rounded-lg bg-gradient-to-r from-brand-100/90 via-brand-50 to-sky-50/80 dark:from-[#006A4E]/55 dark:via-emerald-500/25 dark:to-teal-500/15 border border-brand-200/95 dark:border-emerald-400/40 shadow-[0_2px_10px_-3px_rgba(79,70,229,0.16)] dark:shadow-[0_4px_14px_-4px_rgba(0,106,78,0.55)]"
                                                />
                                              )}
                                              <span
                                                className={`relative z-10 h-1.5 w-1.5 rounded-full shrink-0 transition-all duration-200 ${
                                                  screenActive
                                                    ? "bg-brand-600 dark:bg-emerald-300 ring-2 ring-brand-500/25 dark:ring-emerald-300/25 scale-110"
                                                    : "bg-slate-300 dark:bg-emerald-300/30 group-hover/leaf:bg-brand-500 dark:group-hover/leaf:bg-emerald-300"
                                                }`}
                                              />
                                              <span className="relative z-10 truncate flex-1">
                                                {screen.label}
                                              </span>
                                              {screenActive && (
                                                <ChevronRight className="relative z-10 h-3 w-3 text-brand-600 dark:text-emerald-300 shrink-0" />
                                              )}
                                            </Link>
                                          );
                                        })
                                      )}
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
              })}

              {showShortcuts && (
                <button
                  type="button"
                  onClick={() => {
                    onOpenShortcuts();
                    onNavigate?.();
                  }}
                  className={`group relative w-full flex items-center rounded-xl text-[13px] select-none transition-[color,background-color,transform] duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] active:scale-[0.985] text-slate-600 dark:text-emerald-100/70 font-medium hover:text-slate-950 dark:hover:text-emerald-50 hover:bg-slate-100/85 dark:hover:bg-emerald-300/[0.06] ${
                    collapsed
                      ? "justify-center h-10 w-10 mx-auto"
                      : "gap-2.5 px-2.5 h-[42px]"
                  }`}
                >
                  <span
                    className={`relative z-10 flex items-center justify-center rounded-lg shrink-0 transition-all duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] bg-slate-100/85 dark:bg-emerald-300/[0.06] text-slate-500 dark:text-emerald-200/60 group-hover:bg-white dark:group-hover:bg-emerald-300/[0.12] group-hover:text-brand-600 dark:group-hover:text-emerald-200 group-hover:shadow-xs group-hover:scale-[1.04] ${
                      collapsed ? "h-8 w-8" : "h-7 w-7"
                    }`}
                  >
                    <Keyboard className="h-[15px] w-[15px]" />
                  </span>

                  {!collapsed && (
                    <>
                      <span className="relative z-10 flex-1 text-left truncate">
                        Keyboard Shortcuts
                      </span>
                      <kbd className="kbd-chip relative z-10 shrink-0">?</kbd>
                    </>
                  )}

                  {collapsed && (
                    <span className="pointer-events-none absolute left-full ml-3 z-50 whitespace-nowrap rounded-xl bg-slate-900 dark:bg-emerald-50 px-2.5 py-1.5 text-xs font-medium text-white dark:text-[#04120e] opacity-0 -translate-x-1 group-hover:opacity-100 group-hover:translate-x-0 transition-all duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] shadow-xl flex items-center gap-2">
                      <span>Keyboard Shortcuts</span>
                      <span className="text-[10px] font-mono opacity-60">?</span>
                    </span>
                  )}
                </button>
              )}
            </nav>
          </div>
        ))}
      </div>
    </LayoutGroup>
  );
});

export default function Sidebar({
  pathname,
  collapsed,
  mobileOpen,
  user,
  stats,
  onToggleCollapsed,
  onCloseMobile,
  onOpenShortcuts,
  onLogout,
}: SidebarProps) {
  const router = useRouter();
  const [workspaceOpen, setWorkspaceOpen] = useState(false);
  const [menuQuery, setMenuQuery] = useState("");
  const [pendingHref, setPendingHref] = useState<string | null>(null);
  const [scrollFade, setScrollFade] = useState({ top: false, bottom: false });
  const [expandedNodes, setExpandedNodes] = useState<Record<string, boolean>>(() => {
    const initial: Record<string, boolean> = {};
    for (const item of NAV_ITEMS) {
      if (item.moduleKey && isActivePath(pathname, item.href)) {
        initial[item.moduleKey] = true;
        if (pathname.includes("/forms/")) {
          initial[`${item.moduleKey}:forms`] = true;
          if (pathname.includes("/forms/setup/")) initial[`${item.moduleKey}:setup`] = true;
          if (pathname.includes("/forms/transaction/"))
            initial[`${item.moduleKey}:transaction`] = true;
        }
        if (pathname.includes("/reports/")) {
          initial[`${item.moduleKey}:reports`] = true;
        }
      }
    }
    return initial;
  });

  const workspaceRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const desktopScrollRef = useRef<HTMLDivElement>(null);
  const skipAutoExpandRef = useRef(false);

  // Sync optimistic selection once route navigation completes
  useEffect(() => {
    setPendingHref(null);
  }, [pathname]);

  const activePath = pendingHref ?? pathname;

  useEffect(() => {
    if (skipAutoExpandRef.current) {
      skipAutoExpandRef.current = false;
      return;
    }
    setExpandedNodes((prev) => {
      const next = { ...prev };
      let changed = false;
      for (const item of NAV_ITEMS) {
        if (item.moduleKey && isActivePath(pathname, item.href)) {
          const keysToOpen: string[] = [item.moduleKey];
          if (pathname.includes("/forms/")) {
            keysToOpen.push(`${item.moduleKey}:forms`);
            if (pathname.includes("/forms/setup/")) keysToOpen.push(`${item.moduleKey}:setup`);
            if (pathname.includes("/forms/transaction/"))
              keysToOpen.push(`${item.moduleKey}:transaction`);
          }
          if (pathname.includes("/reports/")) {
            keysToOpen.push(`${item.moduleKey}:reports`);
          }
          for (const k of keysToOpen) {
            if (!next[k]) {
              next[k] = true;
              changed = true;
            }
          }
        }
      }
      return changed ? next : prev;
    });
  }, [pathname]);

  // Smooth top/bottom scroll edge indicators for desktop nav viewport
  const updateScrollFade = useCallback(() => {
    const el = desktopScrollRef.current;
    if (!el || collapsed) {
      setScrollFade({ top: false, bottom: false });
      return;
    }
    const top = el.scrollTop > 8;
    const bottom = el.scrollHeight - el.scrollTop - el.clientHeight > 8;
    setScrollFade((prev) =>
      prev.top === top && prev.bottom === bottom ? prev : { top, bottom }
    );
  }, [collapsed]);

  useEffect(() => {
    updateScrollFade();
    const el = desktopScrollRef.current;
    if (!el || collapsed) return;
    const ro = new ResizeObserver(updateScrollFade);
    ro.observe(el);
    const timer = setTimeout(updateScrollFade, 280);
    return () => {
      ro.disconnect();
      clearTimeout(timer);
    };
  }, [collapsed, expandedNodes, menuQuery, updateScrollFade]);

  const allExpanded = ALL_TREE_NODE_KEYS.every((key) => !!expandedNodes[key]);
  const anyExpanded = ALL_TREE_NODE_KEYS.some((key) => !!expandedNodes[key]);

  const handleToggleNode = useCallback((key: string) => {
    setExpandedNodes((prev) => {
      const willOpen = !prev[key];
      const next = { ...prev, [key]: willOpen };
      if (!willOpen) {
        const prefix = `${key}:`;
        for (const k of Object.keys(next)) {
          if (k.startsWith(prefix)) {
            next[k] = false;
          }
        }
      }
      return next;
    });
  }, []);

  const handleSelectHref = useCallback(
    (href: string, moduleKey?: string) => {
      setPendingHref(href);
      if (moduleKey && !collapsed) {
        if (href === pathname) {
          // Clicking the already-active module header toggles its tree cleanly
          handleToggleNode(moduleKey);
        } else {
          // Navigating into a module ensures its branch stays smoothly expanded
          setExpandedNodes((prev) =>
            prev[moduleKey] ? prev : { ...prev, [moduleKey]: true }
          );
        }
      }
    },
    [collapsed, handleToggleNode, pathname]
  );

  const handleExpandAll = useCallback(() => {
    const next: Record<string, boolean> = {};
    for (const key of ALL_TREE_NODE_KEYS) {
      next[key] = true;
    }
    setExpandedNodes(next);
  }, []);

  const handleCollapseAll = useCallback(() => {
    skipAutoExpandRef.current = true;
    setExpandedNodes({});
  }, []);

  useEffect(() => {
    const onDown = (e: MouseEvent) => {
      if (workspaceRef.current && !workspaceRef.current.contains(e.target as Node)) {
        setWorkspaceOpen(false);
      }
    };
    document.addEventListener("mousedown", onDown);
    return () => document.removeEventListener("mousedown", onDown);
  }, []);

  const { totalChatUnread } = useRealtime();

  const badges = useMemo(
    () => ({ devices: stats.devices, events: stats.events, chat: totalChatUnread }),
    [stats.devices, stats.events, totalChatUnread]
  );

  return (
    <>
      {/* Desktop Collapsible Rail */}
      <aside
        style={{ width: collapsed ? 76 : 276 }}
        className="sidebar-rail hidden lg:flex flex-col shrink-0 sticky top-0 h-screen bg-gradient-to-b from-white via-white to-indigo-50/40 dark:from-[#061612] dark:via-[#05110e] dark:to-[#04140f] backdrop-blur-2xl border-r border-slate-200/85 dark:border-emerald-300/[0.10] shadow-[4px_0_24px_-16px_rgba(15,23,42,0.12)] dark:shadow-[4px_0_28px_-14px_rgba(0,0,0,0.65)] z-30"
      >
        {/* Brand & Tenant Switcher */}
        <div
          ref={workspaceRef}
          className={`relative h-[64px] flex items-center border-b border-slate-200/75 dark:border-emerald-300/[0.08] transition-[padding] duration-250 ${
            collapsed ? "justify-center px-2" : "justify-between px-3.5"
          }`}
        >
          <button
            type="button"
            onClick={() => (collapsed ? router.push("/dashboard") : setWorkspaceOpen((p) => !p))}
            className={`flex items-center gap-2.5 min-w-0 rounded-xl transition-all duration-200 active:scale-[0.98] ${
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
                  className={`h-3.5 w-3.5 text-slate-400 dark:text-emerald-200/50 transition-transform duration-200 shrink-0 ${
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
              className="ml-1 p-1.5 rounded-lg text-slate-400 dark:text-emerald-200/55 hover:text-slate-700 dark:hover:text-emerald-100 hover:bg-slate-100 dark:hover:bg-emerald-300/[0.08] transition active:scale-95 shrink-0"
            >
              <PanelLeft className="h-4 w-4" />
            </button>
          )}

          <AnimatePresence>
            {workspaceOpen && !collapsed && (
              <motion.div
                variants={APPLE_POPOVER_VARIANTS}
                initial="hidden"
                animate="visible"
                exit="exit"
                className="absolute left-3 right-3 top-[60px] z-50 rounded-2xl glass-elevated p-3 space-y-2.5 origin-top will-change-transform"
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

        {/* Sidebar Search & Expand/Collapse Control Deck */}
        <div
          className={`py-3 border-b border-slate-200/65 dark:border-emerald-300/[0.07] bg-slate-50/55 dark:bg-emerald-300/[0.02] transition-[padding] duration-250 ${
            collapsed ? "px-2" : "px-3 space-y-2"
          }`}
        >
          {collapsed ? (
            <button
              type="button"
              onClick={() => {
                onToggleCollapsed();
                setTimeout(() => searchInputRef.current?.focus(), 290);
              }}
              title="Search menu"
              aria-label="Search sidebar menu"
              className="mx-auto h-10 w-10 rounded-xl border border-slate-200/85 dark:border-emerald-300/[0.12] bg-white dark:bg-emerald-300/[0.05] hover:border-indigo-300 dark:hover:border-emerald-400/35 text-slate-500 dark:text-emerald-200/70 hover:text-indigo-600 dark:hover:text-emerald-300 flex items-center justify-center shadow-xs transition active:scale-95"
            >
              <Search className="h-4 w-4" />
            </button>
          ) : (
            <>
              <div className="relative group">
                <Search className="h-3.5 w-3.5 text-slate-400 dark:text-emerald-300/70 group-focus-within:text-indigo-600 dark:group-focus-within:text-emerald-300 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none transition-colors" />
                <input
                  ref={searchInputRef}
                  type="text"
                  value={menuQuery}
                  onChange={(e) => setMenuQuery(e.target.value)}
                  placeholder="Search menu..."
                  aria-label="Search sidebar menu"
                  className="w-full rounded-xl border border-slate-200/90 dark:border-emerald-300/[0.13] bg-white dark:bg-[#081b16] pl-8 pr-7 py-2 text-xs text-slate-900 dark:text-emerald-50 placeholder:text-slate-400 dark:placeholder:text-emerald-200/45 focus:border-indigo-400 dark:focus:border-emerald-400/60 focus:ring-2 focus:ring-indigo-500/15 dark:focus:ring-emerald-400/15 focus:outline-none transition-all shadow-xs"
                />
                {menuQuery && (
                  <button
                    type="button"
                    onClick={() => setMenuQuery("")}
                    aria-label="Clear menu search"
                    className="absolute right-2 top-1/2 -translate-y-1/2 p-0.5 rounded-md text-slate-400 hover:text-slate-700 dark:text-emerald-200/55 dark:hover:text-emerald-100 hover:bg-slate-100 dark:hover:bg-emerald-300/[0.10] transition active:scale-90"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>

              <div className="grid grid-cols-2 gap-1.5 rounded-xl bg-slate-200/55 dark:bg-emerald-300/[0.05] p-1 border border-slate-200/75 dark:border-emerald-300/[0.08]">
                <button
                  type="button"
                  onClick={handleExpandAll}
                  disabled={allExpanded}
                  className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-white/90 dark:bg-[#09201a]/90 hover:bg-white dark:hover:bg-emerald-500/20 hover:text-indigo-700 dark:hover:text-emerald-100 disabled:opacity-45 disabled:shadow-none disabled:pointer-events-none px-2 py-1 text-[11px] font-semibold text-slate-700 dark:text-emerald-100/85 shadow-xs transition active:scale-[0.97]"
                >
                  <ChevronsUpDown className="h-3 w-3 text-indigo-500 dark:text-emerald-300" />
                  Expand All
                </button>
                <button
                  type="button"
                  onClick={handleCollapseAll}
                  disabled={!anyExpanded}
                  className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-white/90 dark:bg-[#09201a]/90 hover:bg-white dark:hover:bg-emerald-500/20 hover:text-indigo-700 dark:hover:text-emerald-100 disabled:opacity-45 disabled:shadow-none disabled:pointer-events-none px-2 py-1 text-[11px] font-semibold text-slate-700 dark:text-emerald-100/85 shadow-xs transition active:scale-[0.97]"
                >
                  <ChevronsDownUp className="h-3 w-3 text-slate-400 dark:text-emerald-200/75" />
                  Collapse All
                </button>
              </div>
            </>
          )}
        </div>

        {/* Navigation Links with Scroll Edge Fades */}
        <div className="relative flex-1 min-h-0 flex flex-col">
          {!collapsed && (
            <div
              aria-hidden="true"
              className={`pointer-events-none absolute inset-x-0 top-0 h-5 z-10 bg-gradient-to-b from-white dark:from-[#061612] to-transparent transition-opacity duration-200 ${
                scrollFade.top ? "opacity-100" : "opacity-0"
              }`}
            />
          )}

          <div
            ref={desktopScrollRef}
            onScroll={updateScrollFade}
            className={`flex-1 py-4 ${
              collapsed ? "px-2 overflow-visible" : "px-3 overflow-y-auto sidebar-scroll"
            }`}
          >
            <SidebarNavList
              activePath={activePath}
              collapsed={collapsed}
              badges={badges}
              layoutId="desktopActiveNav"
              searchQuery={menuQuery}
              expandedNodes={expandedNodes}
              scrollContainerRef={desktopScrollRef}
              onToggleNode={handleToggleNode}
              onSelectHref={handleSelectHref}
              onOpenShortcuts={onOpenShortcuts}
            />

            {collapsed && (
              <div className="mt-4 pt-3 border-t border-slate-200/70 dark:border-emerald-300/[0.08] flex flex-col items-center gap-1.5">
                <button
                  type="button"
                  onClick={onToggleCollapsed}
                  title="Expand sidebar (Ctrl+B)"
                  aria-label="Expand sidebar"
                  className="h-9 w-9 rounded-xl flex items-center justify-center text-slate-400 dark:text-emerald-200/60 hover:text-slate-800 dark:hover:text-emerald-100 hover:bg-slate-100 dark:hover:bg-emerald-300/[0.08] transition active:scale-95"
                >
                  <PanelLeftOpen className="h-4 w-4" />
                </button>
              </div>
            )}
          </div>

          {!collapsed && (
            <div
              aria-hidden="true"
              className={`pointer-events-none absolute inset-x-0 bottom-0 h-5 z-10 bg-gradient-to-t from-white dark:from-[#04140f] to-transparent transition-opacity duration-200 ${
                scrollFade.bottom ? "opacity-100" : "opacity-0"
              }`}
            />
          )}
        </div>

        {/* Sidebar Footer */}
        <div className="p-2.5 border-t border-slate-200/75 dark:border-emerald-300/[0.08] bg-gradient-to-t from-slate-50/75 via-white/80 to-white/60 dark:from-[#040f0c] dark:via-[#05110e]/90 dark:to-[#05110e]/70">
          {collapsed ? (
            <button
              type="button"
              onClick={onLogout}
              title="Sign Out"
              aria-label="Sign Out"
              className="group relative mx-auto h-10 w-10 rounded-xl border border-slate-200/85 dark:border-emerald-300/[0.12] bg-white/95 dark:bg-emerald-300/[0.05] hover:border-rose-300/90 dark:hover:border-rose-400/40 hover:bg-gradient-to-br hover:from-rose-500 hover:to-rose-600 dark:hover:from-rose-500/90 dark:hover:to-rose-600/90 text-slate-500 dark:text-emerald-200/75 hover:text-white dark:hover:text-white shadow-xs hover:shadow-[0_6px_18px_-4px_rgba(225,29,72,0.45)] flex items-center justify-center transition-all duration-250 ease-[cubic-bezier(0.22,1,0.36,1)] active:scale-95"
            >
              <LogOut className="h-[15px] w-[15px] transition-transform duration-250 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:translate-x-0.5" />
              <span className="pointer-events-none absolute left-full ml-3 z-50 whitespace-nowrap rounded-xl bg-slate-900 dark:bg-emerald-50 px-2.5 py-1.5 text-xs font-medium text-white dark:text-[#04120e] opacity-0 -translate-x-1 group-hover:opacity-100 group-hover:translate-x-0 transition-all duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] shadow-xl flex items-center gap-1.5">
                <span>Sign Out</span>
                <span className="text-[10px] opacity-60">· End session</span>
              </span>
            </button>
          ) : (
            <button
              type="button"
              onClick={onLogout}
              className="group relative w-full overflow-hidden rounded-xl border border-slate-200/85 dark:border-emerald-300/[0.12] bg-gradient-to-r from-white via-white to-indigo-50/45 dark:from-[#081b16]/90 dark:via-[#071813]/90 dark:to-emerald-500/[0.06] hover:border-rose-300/85 dark:hover:border-rose-400/35 hover:from-rose-50/90 hover:via-white hover:to-rose-50/50 dark:hover:from-rose-500/[0.14] dark:hover:via-rose-500/[0.06] dark:hover:to-[#081b16]/90 px-2.5 py-2 text-left shadow-[0_1px_2px_rgba(15,23,42,0.04)] hover:shadow-[0_8px_22px_-10px_rgba(225,29,72,0.28)] dark:shadow-[0_2px_8px_rgba(0,0,0,0.35)] dark:hover:shadow-[0_10px_24px_-10px_rgba(225,29,72,0.35)] ring-1 ring-inset ring-white/80 dark:ring-emerald-200/[0.04] hover:ring-rose-200/40 dark:hover:ring-rose-300/[0.08] transition-all duration-250 ease-[cubic-bezier(0.22,1,0.36,1)] active:scale-[0.985]"
            >
              <span className="pointer-events-none absolute inset-x-4 top-0 h-px bg-gradient-to-r from-transparent via-indigo-400/30 dark:via-emerald-400/30 to-transparent group-hover:via-rose-400/50 transition-colors duration-250" />
              <div className="relative flex items-center justify-between gap-2.5">
                <div className="flex items-center gap-2.5 min-w-0">
                  <span className="h-8 w-8 rounded-lg border border-slate-200/85 dark:border-emerald-300/[0.14] bg-slate-50/95 dark:bg-emerald-300/[0.07] group-hover:border-rose-500/80 dark:group-hover:border-rose-400/50 group-hover:bg-gradient-to-br group-hover:from-rose-500 group-hover:to-rose-600 text-slate-500 dark:text-emerald-200/80 group-hover:text-white group-hover:shadow-[0_4px_12px_-2px_rgba(225,29,72,0.45)] flex items-center justify-center shrink-0 transition-all duration-250 ease-[cubic-bezier(0.22,1,0.36,1)]">
                    <LogOut className="h-3.5 w-3.5 transition-transform duration-250 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:translate-x-0.5" />
                  </span>
                  <div className="min-w-0">
                    <div className="text-[12.5px] font-semibold tracking-[-0.01em] text-slate-800 dark:text-emerald-50 group-hover:text-rose-700 dark:group-hover:text-rose-200 leading-tight transition-colors duration-200 truncate">
                      Sign Out
                    </div>
                    <div className="text-[10.5px] text-slate-400 dark:text-emerald-200/55 group-hover:text-rose-500/80 dark:group-hover:text-rose-300/75 leading-tight mt-0.5 transition-colors duration-200 truncate">
                      {user?.full_name?.split(" ")[0]
                        ? `End ${user.full_name.split(" ")[0]}'s session`
                        : "End active session"}
                    </div>
                  </div>
                </div>
                <span className="h-6 w-6 rounded-md bg-slate-100/80 dark:bg-emerald-300/[0.06] group-hover:bg-rose-100/85 dark:group-hover:bg-rose-500/20 text-slate-400 dark:text-emerald-200/50 group-hover:text-rose-600 dark:group-hover:text-rose-300 flex items-center justify-center shrink-0 transition-all duration-200">
                  <ChevronRight className="h-3.5 w-3.5 transition-transform duration-250 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:translate-x-0.5" />
                </span>
              </div>
            </button>
          )}
        </div>
      </aside>

      {/* Mobile Slide-Over Drawer */}
      <AnimatePresence>
        {mobileOpen && (
          <>
            <motion.div
              variants={APPLE_BACKDROP_VARIANTS}
              initial="hidden"
              animate="visible"
              exit="exit"
              onClick={onCloseMobile}
              className="fixed inset-0 z-40 bg-slate-950/50 dark:bg-[#010906]/75 backdrop-blur-md lg:hidden"
            />
            <motion.aside
              initial={{ x: -290, opacity: 0.9 }}
              animate={{ x: 0, opacity: 1, transition: APPLE_SHEET_SPRING }}
              exit={{ x: -290, opacity: 0.9, transition: { duration: 0.22, ease: APPLE_EASE } }}
              className="fixed inset-y-0 left-0 z-50 w-[284px] bg-gradient-to-b from-white via-white to-indigo-50/40 dark:from-[#061612] dark:via-[#05110e] dark:to-[#04140f] backdrop-blur-2xl border-r border-slate-200/80 dark:border-emerald-300/[0.12] shadow-2xl flex flex-col lg:hidden will-change-transform"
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
                  className="p-1.5 rounded-lg text-slate-400 dark:text-emerald-200/65 hover:text-slate-700 dark:hover:text-emerald-100 hover:bg-slate-100 dark:hover:bg-emerald-300/[0.08] active:scale-95 transition"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="px-3.5 py-3 border-b border-slate-200/65 dark:border-emerald-300/[0.07] bg-slate-50/55 dark:bg-emerald-300/[0.02] space-y-2">
                <div className="relative group">
                  <Search className="h-3.5 w-3.5 text-slate-400 dark:text-emerald-300/70 group-focus-within:text-indigo-600 dark:group-focus-within:text-emerald-300 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none transition-colors" />
                  <input
                    type="text"
                    value={menuQuery}
                    onChange={(e) => setMenuQuery(e.target.value)}
                    placeholder="Search menu..."
                    aria-label="Search sidebar menu"
                    className="w-full rounded-xl border border-slate-200/90 dark:border-emerald-300/[0.13] bg-white dark:bg-[#081b16] pl-8 pr-7 py-2 text-xs text-slate-900 dark:text-emerald-50 placeholder:text-slate-400 dark:placeholder:text-emerald-200/45 focus:border-indigo-400 dark:focus:border-emerald-400/60 focus:ring-2 focus:ring-indigo-500/15 dark:focus:ring-emerald-400/15 focus:outline-none transition-all shadow-xs"
                  />
                  {menuQuery && (
                    <button
                      type="button"
                      onClick={() => setMenuQuery("")}
                      aria-label="Clear menu search"
                      className="absolute right-2 top-1/2 -translate-y-1/2 p-0.5 rounded-md text-slate-400 hover:text-slate-700 dark:text-emerald-200/55 dark:hover:text-emerald-100 transition active:scale-90"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-2 gap-1.5 rounded-xl bg-slate-200/55 dark:bg-emerald-300/[0.05] p-1 border border-slate-200/75 dark:border-emerald-300/[0.08]">
                  <button
                    type="button"
                    onClick={handleExpandAll}
                    disabled={allExpanded}
                    className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-white/90 dark:bg-[#09201a]/90 hover:bg-white dark:hover:bg-emerald-500/20 disabled:opacity-45 disabled:shadow-none disabled:pointer-events-none px-2 py-1 text-[11px] font-semibold text-slate-700 dark:text-emerald-100/85 shadow-xs transition active:scale-[0.97]"
                  >
                    <ChevronsUpDown className="h-3 w-3 text-indigo-500 dark:text-emerald-300" />
                    Expand All
                  </button>
                  <button
                    type="button"
                    onClick={handleCollapseAll}
                    disabled={!anyExpanded}
                    className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-white/90 dark:bg-[#09201a]/90 hover:bg-white dark:hover:bg-emerald-500/20 disabled:opacity-45 disabled:shadow-none disabled:pointer-events-none px-2 py-1 text-[11px] font-semibold text-slate-700 dark:text-emerald-100/85 shadow-xs transition active:scale-[0.97]"
                  >
                    <ChevronsDownUp className="h-3 w-3 text-slate-400 dark:text-emerald-200/75" />
                    Collapse All
                  </button>
                </div>
              </div>

              <div className="p-3.5 flex-1 overflow-y-auto sidebar-scroll">
                <SidebarNavList
                  activePath={activePath}
                  collapsed={false}
                  badges={badges}
                  layoutId="mobileActiveNav"
                  searchQuery={menuQuery}
                  expandedNodes={expandedNodes}
                  onToggleNode={handleToggleNode}
                  onSelectHref={handleSelectHref}
                  onOpenShortcuts={onOpenShortcuts}
                  onNavigate={onCloseMobile}
                />
              </div>

              <div className="p-3 border-t border-slate-200/75 dark:border-emerald-300/[0.08] bg-gradient-to-t from-slate-50/75 via-white/80 to-white/60 dark:from-[#040f0c] dark:via-[#05110e]/90 dark:to-[#05110e]/70">
                <button
                  type="button"
                  onClick={onLogout}
                  className="group relative w-full overflow-hidden rounded-xl border border-slate-200/85 dark:border-emerald-300/[0.12] bg-gradient-to-r from-white via-white to-indigo-50/45 dark:from-[#081b16]/90 dark:via-[#071813]/90 dark:to-emerald-500/[0.06] hover:border-rose-300/85 dark:hover:border-rose-400/35 hover:from-rose-50/90 hover:via-white hover:to-rose-50/50 dark:hover:from-rose-500/[0.14] dark:hover:via-rose-500/[0.06] dark:hover:to-[#081b16]/90 px-3 py-2.5 text-left shadow-xs hover:shadow-[0_8px_22px_-10px_rgba(225,29,72,0.28)] ring-1 ring-inset ring-white/80 dark:ring-emerald-200/[0.04] transition-all duration-250 ease-[cubic-bezier(0.22,1,0.36,1)] active:scale-[0.985]"
                >
                  <div className="flex items-center justify-between gap-2.5">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className="h-8 w-8 rounded-lg border border-slate-200/85 dark:border-emerald-300/[0.14] bg-slate-50/95 dark:bg-emerald-300/[0.07] group-hover:border-rose-500/80 dark:group-hover:border-rose-400/50 group-hover:bg-gradient-to-br group-hover:from-rose-500 group-hover:to-rose-600 text-slate-500 dark:text-emerald-200/80 group-hover:text-white flex items-center justify-center shrink-0 transition-all duration-250 ease-[cubic-bezier(0.22,1,0.36,1)]">
                        <LogOut className="h-3.5 w-3.5 transition-transform duration-250 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:translate-x-0.5" />
                      </span>
                      <div className="min-w-0">
                        <div className="text-[12.5px] font-semibold text-slate-800 dark:text-emerald-50 group-hover:text-rose-700 dark:group-hover:text-rose-200 leading-tight transition-colors">
                          Sign Out
                        </div>
                        <div className="text-[10.5px] text-slate-400 dark:text-emerald-200/55 group-hover:text-rose-500/80 dark:group-hover:text-rose-300/75 leading-tight mt-0.5 transition-colors truncate">
                          {user?.full_name?.split(" ")[0]
                            ? `End ${user.full_name.split(" ")[0]}'s session`
                            : "End active session"}
                        </div>
                      </div>
                    </div>
                    <span className="h-6 w-6 rounded-md bg-slate-100/80 dark:bg-emerald-300/[0.06] group-hover:bg-rose-100/85 dark:group-hover:bg-rose-500/20 text-slate-400 dark:text-emerald-200/50 group-hover:text-rose-600 dark:group-hover:text-rose-300 flex items-center justify-center shrink-0 transition-all duration-200">
                      <ChevronRight className="h-3.5 w-3.5 transition-transform duration-250 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:translate-x-0.5" />
                    </span>
                  </div>
                </button>
              </div>
            </motion.aside>
          </>
        )}
      </AnimatePresence>
    </>
  );
}
