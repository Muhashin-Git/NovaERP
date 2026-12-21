"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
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
  ShieldCheck,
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
  APPLE_SIDEBAR_SPRING,
  EASE_CURVE,
  SPRING_NAV_PILL,
  TREE_TRANSITION,
} from "@/config/motion";
import { ERP_MODULES, ERP_MODULE_MAP } from "@/modules/shared/registry";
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

function SidebarNavList({
  activePath,
  collapsed,
  badges,
  layoutId,
  searchQuery,
  expandedNodes,
  onToggleNode,
  onSelectHref,
  onNavigate,
}: {
  activePath: string;
  collapsed: boolean;
  badges: { devices: number; events: number };
  layoutId: string;
  searchQuery: string;
  expandedNodes: Record<string, boolean>;
  onToggleNode: (key: string) => void;
  onSelectHref: (href: string, moduleKey?: string) => void;
  onNavigate?: () => void;
}) {
  const activeLinkRef = useRef<HTMLAnchorElement | null>(null);
  const q = searchQuery.trim().toLowerCase();
  const isSearching = q.length > 0;

  useEffect(() => {
    if (collapsed) return;
    const timer = setTimeout(() => {
      activeLinkRef.current?.scrollIntoView({
        block: "nearest",
        behavior: "smooth",
      });
    }, 160);
    return () => clearTimeout(timer);
  }, [activePath, collapsed]);

  let totalVisibleItems = 0;

  const renderedSections = NAV_SECTIONS.map((section) => {
    const items = NAV_ITEMS.filter((item) => item.section === section);

    const visibleEntries = items
      .map((item) => {
        const moduleDef = item.moduleKey ? ERP_MODULE_MAP[item.moduleKey] : undefined;
        const itemMatches =
          !isSearching ||
          item.label.toLowerCase().includes(q) ||
          item.desc.toLowerCase().includes(q);

        if (!moduleDef) {
          return itemMatches ? { item, moduleDef: undefined, filteredGroups: undefined } : null;
        }

        if (!isSearching) {
          return { item, moduleDef, filteredGroups: moduleDef.groups };
        }

        const filteredGroups = moduleDef.groups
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

    totalVisibleItems += visibleEntries.length;

    if (visibleEntries.length === 0) return null;

    return (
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
            const isDirectSelected = isExactActive || (!moduleDef && isSectionActive);
            const isParentOfSelected = !!moduleDef && isSectionActive && !isExactActive;

            const Icon = item.icon;
            const badgeCount =
              item.badgeKey === "devices"
                ? badges.devices
                : item.badgeKey === "events"
                ? badges.events
                : 0;
            const isExpanded = item.moduleKey
              ? isSearching || !!expandedNodes[item.moduleKey]
              : false;

            return (
              <div key={item.href}>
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
                    className={`group relative flex-1 flex items-center rounded-xl text-[13px] select-none transition-[color,background-color,transform] duration-200 ease-out active:scale-[0.98] ${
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
                    {/* Standard App Palette Gliding Selection Pill */}
                    {isDirectSelected && (
                      <motion.span
                        layoutId={layoutId}
                        transition={SPRING_NAV_PILL}
                        className="absolute inset-0 rounded-xl bg-gradient-to-r from-brand-100/85 via-brand-50/95 to-sky-50/75 dark:from-[#006A4E]/50 dark:via-emerald-500/20 dark:to-teal-500/[0.12] border border-brand-200/95 dark:border-emerald-400/35 shadow-[0_2px_10px_-3px_rgba(79,70,229,0.16)] dark:shadow-[0_6px_18px_-6px_rgba(0,106,78,0.55)]"
                      />
                    )}

                    {/* Subtle Parent Highlight when a Nested Child Screen is Active */}
                    {isParentOfSelected && (
                      <motion.span
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        transition={{ duration: 0.2, ease: EASE_CURVE }}
                        className="absolute inset-0 rounded-xl bg-slate-100/85 dark:bg-emerald-300/[0.06] border border-slate-200/85 dark:border-emerald-300/[0.14]"
                      />
                    )}

                    {/* Active Left Indicator Accent */}
                    {!collapsed && (isDirectSelected || isParentOfSelected) && (
                      <motion.span
                        layout
                        transition={SPRING_NAV_PILL}
                        className={`relative z-10 h-5 w-[3px] -ml-1 rounded-full shrink-0 ${
                          isDirectSelected
                            ? "bg-gradient-to-b from-brand-600 to-sky-500 dark:from-emerald-300 dark:to-teal-300"
                            : "bg-brand-400/70 dark:bg-emerald-400/50"
                        }`}
                      />
                    )}

                    {/* Icon Badge Container */}
                    <span
                      className={`relative z-10 flex items-center justify-center rounded-lg shrink-0 transition-all duration-200 ${
                        collapsed ? "h-8 w-8" : "h-7 w-7"
                      } ${
                        isDirectSelected
                          ? "bg-white dark:bg-emerald-500/25 text-brand-600 dark:text-emerald-300 border border-brand-200/85 dark:border-emerald-400/35 shadow-xs"
                          : isParentOfSelected
                          ? "bg-brand-50 dark:bg-emerald-500/15 text-brand-600 dark:text-emerald-300 border border-brand-200/75 dark:border-emerald-400/25"
                          : "bg-slate-100/85 dark:bg-emerald-300/[0.06] text-slate-500 dark:text-emerald-200/60 group-hover:bg-white dark:group-hover:bg-emerald-300/[0.12] group-hover:text-brand-600 dark:group-hover:text-emerald-200 group-hover:shadow-xs group-active:scale-95"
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

                    {collapsed && (
                      <span className="pointer-events-none absolute left-full ml-3 z-50 whitespace-nowrap rounded-xl bg-slate-900 dark:bg-emerald-50 px-2.5 py-1.5 text-xs font-medium text-white dark:text-[#04120e] opacity-0 -translate-x-1 group-hover:opacity-100 group-hover:translate-x-0 transition-all shadow-xl flex items-center gap-2">
                        <span>{item.label}</span>
                        <span className="text-[10px] font-mono opacity-60">{item.shortcut}</span>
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
                      className={`absolute right-1.5 z-20 h-7 w-7 rounded-lg flex items-center justify-center transition-all duration-150 active:scale-90 ${
                        isDirectSelected
                          ? "text-brand-600 dark:text-emerald-200 hover:bg-brand-200/50 dark:hover:bg-emerald-400/20"
                          : isParentOfSelected
                          ? "text-brand-600 dark:text-emerald-300 hover:bg-slate-200/80 dark:hover:bg-emerald-400/15"
                          : "text-slate-400 dark:text-emerald-200/55 hover:text-slate-700 dark:hover:text-emerald-100 hover:bg-slate-200/65 dark:hover:bg-emerald-300/[0.10]"
                      }`}
                    >
                      <ChevronRight
                        className={`h-3.5 w-3.5 transition-transform duration-200 ease-out ${
                          isExpanded ? "rotate-90" : ""
                        }`}
                      />
                    </button>
                  )}
                </div>

                {/* Smooth Collapsible 3-Level ERP Module Tree */}
                <AnimatePresence initial={false}>
                  {!collapsed && moduleDef && filteredGroups && item.moduleKey && isExpanded && (
                    <motion.div
                      initial={{ opacity: 0, height: 0 }}
                      animate={{ opacity: 1, height: "auto" }}
                      exit={{ opacity: 0, height: 0 }}
                      transition={TREE_TRANSITION}
                      className="overflow-hidden"
                    >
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
                          const GroupIcon = group.key === "forms" ? FolderOpen : FileBarChart2;
                          const groupHasActive =
                            group.key === "forms"
                              ? activePath.startsWith(`${item.href}/forms/`)
                              : activePath.startsWith(`${item.href}/reports/`);

                          return (
                            <div key={group.key}>
                              <button
                                type="button"
                                onClick={() => onToggleNode(groupKey)}
                                className={`w-full flex items-center justify-between gap-2 rounded-lg px-2 py-1.5 text-[12px] font-semibold select-none transition-all duration-200 active:scale-[0.98] ${
                                  groupHasActive
                                    ? "bg-gradient-to-r from-indigo-50/70 via-indigo-50/35 to-transparent dark:from-emerald-400/[0.09] dark:via-emerald-500/[0.04] dark:to-transparent text-indigo-700 dark:text-emerald-200 hover:bg-indigo-50/50 dark:hover:bg-emerald-300/[0.05]"
                                    : "text-slate-600 dark:text-emerald-100/80 hover:bg-slate-100/80 dark:hover:bg-emerald-300/[0.06]"
                                }`}
                              >
                                <span className="flex items-center gap-2 min-w-0">
                                  <GroupIcon
                                    className={`h-3.5 w-3.5 shrink-0 transition-colors ${
                                      groupHasActive
                                        ? "text-indigo-600 dark:text-emerald-300"
                                        : "text-indigo-500/75 dark:text-emerald-300/75"
                                    }`}
                                  />
                                  <span className="truncate">{group.label}</span>
                                </span>
                                <ChevronRight
                                  className={`h-3 w-3 transition-transform duration-200 ease-out shrink-0 ${
                                    groupHasActive
                                      ? "text-indigo-500 dark:text-emerald-300"
                                      : "text-slate-400 dark:text-emerald-200/50"
                                  } ${groupOpen ? "rotate-90" : ""}`}
                                />
                              </button>

                              {/* Level 2 -> SubGroups (Setup / Transaction) with smooth height transition */}
                              <AnimatePresence initial={false}>
                                {groupOpen && group.subGroups && (
                                  <motion.div
                                    initial={{ opacity: 0, height: 0 }}
                                    animate={{ opacity: 1, height: "auto" }}
                                    exit={{ opacity: 0, height: 0 }}
                                    transition={TREE_TRANSITION}
                                    className="overflow-hidden"
                                  >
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
                                              className={`w-full flex items-center justify-between gap-1.5 rounded-lg px-2 py-1.5 text-[11.5px] font-semibold select-none transition-all duration-200 active:scale-[0.98] ${
                                                subHasActive
                                                  ? "bg-gradient-to-r from-indigo-50/80 via-indigo-50/45 to-transparent dark:from-emerald-400/[0.12] dark:via-emerald-500/[0.06] dark:to-transparent text-indigo-700 dark:text-emerald-200 hover:bg-indigo-50/50 dark:hover:bg-emerald-300/[0.05]"
                                                  : "text-slate-600 dark:text-emerald-100/75 hover:bg-slate-100/75 dark:hover:bg-emerald-300/[0.05]"
                                              }`}
                                            >
                                              <span className="flex items-center gap-1.5 min-w-0">
                                                <SubIcon
                                                  className={`h-3 w-3 shrink-0 transition-colors ${
                                                    subHasActive
                                                      ? "text-indigo-600 dark:text-emerald-300"
                                                      : "text-slate-400 dark:text-emerald-300/70"
                                                  }`}
                                                />
                                                <span className="truncate">{sub.label}</span>
                                              </span>
                                              <span className="flex items-center gap-1 shrink-0">
                                                <span
                                                  className={`rounded-md px-1.5 py-0.5 text-[9.5px] font-mono leading-none transition-colors ${
                                                    subHasActive
                                                      ? "bg-indigo-100/90 dark:bg-emerald-400/20 text-indigo-700 dark:text-emerald-200"
                                                      : "bg-slate-100 dark:bg-emerald-300/[0.07] text-slate-500 dark:text-emerald-200/55"
                                                  }`}
                                                >
                                                  {sub.items.length}
                                                </span>
                                                <ChevronRight
                                                  className={`h-3 w-3 text-slate-400 dark:text-emerald-200/45 transition-transform duration-200 ease-out ${
                                                    subOpen ? "rotate-90" : ""
                                                  }`}
                                                />
                                              </span>
                                            </button>

                                            {/* Level 3 -> Leaf Screens with smooth height + gliding active pill */}
                                            <AnimatePresence initial={false}>
                                              {subOpen && (
                                                <motion.div
                                                  initial={{ opacity: 0, height: 0 }}
                                                  animate={{ opacity: 1, height: "auto" }}
                                                  exit={{ opacity: 0, height: 0 }}
                                                  transition={TREE_TRANSITION}
                                                  className="overflow-hidden"
                                                >
                                                  <div
                                                    className={`mt-1 ml-2 pl-2 border-l space-y-0.5 transition-colors duration-200 ${
                                                      subHasActive
                                                        ? "border-indigo-200/90 dark:border-emerald-400/30"
                                                        : "border-slate-200/65 dark:border-emerald-300/[0.08]"
                                                    }`}
                                                  >
                                                    {sub.items.map((screen) => {
                                                      const screenActive =
                                                        activePath === screen.href;
                                                      return (
                                                        <Link
                                                          key={screen.href}
                                                          ref={
                                                            screenActive ? activeLinkRef : undefined
                                                          }
                                                          href={screen.href}
                                                          onClick={() => {
                                                            onSelectHref(screen.href);
                                                            onNavigate?.();
                                                          }}
                                                          title={screen.label}
                                                          className={`group/leaf relative flex items-center gap-2 rounded-lg px-2.5 py-1.5 text-[11.5px] select-none transition-[color,background-color,transform] duration-150 ease-out active:scale-[0.98] ${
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
                                                    })}
                                                  </div>
                                                </motion.div>
                                              )}
                                            </AnimatePresence>
                                          </div>
                                        );
                                      })}
                                    </div>
                                  </motion.div>
                                )}
                              </AnimatePresence>

                              {/* Level 2 -> Direct Report Items with smooth height + gliding active pill */}
                              <AnimatePresence initial={false}>
                                {groupOpen && group.items && (
                                  <motion.div
                                    initial={{ opacity: 0, height: 0 }}
                                    animate={{ opacity: 1, height: "auto" }}
                                    exit={{ opacity: 0, height: 0 }}
                                    transition={TREE_TRANSITION}
                                    className="overflow-hidden"
                                  >
                                    <div
                                      className={`mt-1 ml-2.5 pl-2.5 border-l space-y-0.5 transition-colors duration-200 ${
                                        groupHasActive
                                          ? "border-indigo-200/90 dark:border-emerald-400/30"
                                          : "border-slate-200/75 dark:border-emerald-300/[0.10]"
                                      }`}
                                    >
                                      {group.items.map((screen) => {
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
                                            className={`group/leaf relative flex items-center gap-2 rounded-lg px-2.5 py-1.5 text-[11.5px] select-none transition-[color,background-color,transform] duration-150 ease-out active:scale-[0.98] ${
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
                                      })}
                                    </div>
                                  </motion.div>
                                )}
                              </AnimatePresence>
                            </div>
                          );
                        })}
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            );
          })}
        </nav>
      </div>
    );
  });

  if (isSearching && totalVisibleItems === 0) {
    return (
      <div className="px-3 py-8 text-center text-xs text-slate-400 dark:text-emerald-200/55">
        No menu items match &ldquo;{searchQuery}&rdquo;
      </div>
    );
  }

  return (
    <LayoutGroup id={layoutId}>
      <div className="space-y-5">{renderedSections}</div>
    </LayoutGroup>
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
  onOpenShortcuts,
  onLogout,
}: SidebarProps) {
  const router = useRouter();
  const [workspaceOpen, setWorkspaceOpen] = useState(false);
  const [menuQuery, setMenuQuery] = useState("");
  const [pendingHref, setPendingHref] = useState<string | null>(null);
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
        if (href !== pathname) {
          skipAutoExpandRef.current = true;
        }
        handleToggleNode(moduleKey);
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

  return (
    <>
      {/* Desktop Collapsible Rail */}
      <motion.aside
        animate={{ width: collapsed ? 76 : 276 }}
        transition={APPLE_SIDEBAR_SPRING}
        className="hidden lg:flex flex-col shrink-0 sticky top-0 h-screen bg-gradient-to-b from-white via-white to-indigo-50/40 dark:from-[#061612] dark:via-[#05110e] dark:to-[#04140f] backdrop-blur-2xl border-r border-slate-200/85 dark:border-emerald-300/[0.10] shadow-[4px_0_24px_-16px_rgba(15,23,42,0.12)] dark:shadow-[4px_0_28px_-14px_rgba(0,0,0,0.65)] z-30"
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
            className={`flex items-center gap-2.5 min-w-0 rounded-xl transition-all active:scale-[0.98] ${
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
          className={`py-3 border-b border-slate-200/65 dark:border-emerald-300/[0.07] bg-slate-50/55 dark:bg-emerald-300/[0.02] ${
            collapsed ? "px-2" : "px-3 space-y-2"
          }`}
        >
          {collapsed ? (
            <button
              type="button"
              onClick={() => {
                onToggleCollapsed();
                setTimeout(() => searchInputRef.current?.focus(), 220);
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

        {/* Navigation Links */}
        <div
          className={`flex-1 py-4 ${
            collapsed ? "px-2 overflow-visible" : "px-3 overflow-y-auto sidebar-scroll"
          }`}
        >
          <SidebarNavList
            activePath={activePath}
            collapsed={collapsed}
            badges={{ devices: stats.devices, events: stats.events }}
            layoutId="desktopActiveNav"
            searchQuery={menuQuery}
            expandedNodes={expandedNodes}
            onToggleNode={handleToggleNode}
            onSelectHref={handleSelectHref}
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
              <button
                type="button"
                onClick={onOpenShortcuts}
                title="Keyboard Shortcuts (?)"
                aria-label="Keyboard shortcuts"
                className="h-9 w-9 rounded-xl flex items-center justify-center text-slate-400 dark:text-emerald-200/60 hover:text-slate-800 dark:hover:text-emerald-100 hover:bg-slate-100 dark:hover:bg-emerald-300/[0.08] transition active:scale-95"
              >
                <Keyboard className="h-4 w-4" />
              </button>
            </div>
          )}
        </div>

        {/* Security Shield Footer */}
        <div className="p-3 border-t border-slate-200/75 dark:border-emerald-300/[0.08] bg-white/70 dark:bg-[#05110e]/70 space-y-2">
          {collapsed ? (
            <Link
              href="/security"
              title="Zero-Trust Protection Active"
              className="mx-auto h-10 w-10 rounded-xl bg-gradient-to-br from-emerald-50 to-teal-50 dark:from-[#006A4E]/35 dark:to-emerald-500/15 border border-emerald-200/70 dark:border-emerald-400/25 flex items-center justify-center text-emerald-600 dark:text-emerald-300 hover:scale-105 transition active:scale-95"
            >
              <ShieldCheck className="h-4 w-4" />
            </Link>
          ) : (
            <>
              <Link
                href="/security"
                className="group block rounded-xl bg-gradient-to-br from-slate-50/95 via-white to-emerald-50/55 dark:from-emerald-300/[0.05] dark:via-emerald-300/[0.02] dark:to-[#006A4E]/25 border border-slate-200/80 dark:border-emerald-300/[0.12] hover:border-emerald-300/90 dark:hover:border-emerald-400/40 px-3 py-2.5 transition-all shadow-xs active:scale-[0.98]"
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
                className="w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg text-[11px] font-medium text-slate-500 dark:text-emerald-200/55 hover:text-slate-800 dark:hover:text-emerald-100 hover:bg-slate-100/80 dark:hover:bg-emerald-300/[0.06] transition active:scale-[0.98]"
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
                  badges={{ devices: stats.devices, events: stats.events }}
                  layoutId="mobileActiveNav"
                  searchQuery={menuQuery}
                  expandedNodes={expandedNodes}
                  onToggleNode={handleToggleNode}
                  onSelectHref={handleSelectHref}
                  onNavigate={onCloseMobile}
                />
              </div>

              <div className="p-3 border-t border-slate-200/75 dark:border-emerald-300/[0.08]">
                <button
                  type="button"
                  onClick={onLogout}
                  className="w-full flex items-center justify-center gap-2 rounded-xl border border-rose-200/80 dark:border-rose-400/25 bg-rose-50/80 dark:bg-rose-500/10 py-2.5 text-xs font-semibold text-rose-600 dark:text-rose-300 hover:bg-rose-100 dark:hover:bg-rose-500/20 transition active:scale-[0.98]"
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
