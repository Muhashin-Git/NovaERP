"use client";

import React, {
  useCallback,
  useDeferredValue,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import {
  ChevronsDownUp,
  ChevronsUpDown,
  Clock,
  LayoutGrid,
  Search,
  Star,
  X,
} from "lucide-react";
import { NAV_ITEMS } from "@/config/navigation";
import {
  APPLE_BACKDROP_VARIANTS,
  APPLE_EASE,
  APPLE_SHEET_SPRING,
  SPRING_SNAPPY,
} from "@/config/motion";
import { ERP_MODULE_MAP } from "@/modules/shared/registry";
import { useAccess } from "@/providers/AccessProvider";
import { useRealtime } from "@/providers/RealtimeProvider";
import { CollapsedFlyoutPortal } from "./sidebar/CollapsedFlyoutPortal";
import { SidebarFooter } from "./sidebar/SidebarFooter";
import { SidebarHeader } from "./sidebar/SidebarHeader";
import { SidebarModuleFocus } from "./sidebar/SidebarModuleFocus";
import { SidebarNavTree } from "./sidebar/SidebarNavTree";
import { SidebarPinnedView, SidebarRecentView } from "./sidebar/SidebarQuickViews";
import { SidebarSearchResults } from "./sidebar/SidebarSearchResults";
import type {
  FlyoutAnchorState,
  SidebarProps,
  SidebarSearchCategory,
  SidebarSearchMatch,
  SidebarViewTab,
} from "./sidebar/types";
import {
  COLLAPSED_SIDEBAR_WIDTH,
  useSidebarState,
} from "./sidebar/useSidebarState";

function scoreMultiTokenMatch(
  tokens: string[],
  primaryText: string,
  codeText: string,
  contextText: string
): number {
  const primary = primaryText.toLowerCase();
  const code = codeText.toLowerCase();
  const codeCompact = code.replace(/-/g, "");
  const context = contextText.toLowerCase();
  const combined = `${primary} ${code} ${codeCompact} ${context}`;

  for (const token of tokens) {
    if (!combined.includes(token)) return 0;
  }

  const fullQuery = tokens.join(" ");
  const compactQuery = tokens.join("");

  if (code === fullQuery || codeCompact === compactQuery || primary === fullQuery) {
    return 120;
  }
  if (code.startsWith(fullQuery) || codeCompact.startsWith(compactQuery)) {
    return 105;
  }
  if (primary.startsWith(fullQuery)) {
    return 95;
  }

  let score = 50;
  for (const token of tokens) {
    if (code === token || codeCompact === token) score += 26;
    else if (primary.startsWith(token) || code.startsWith(token)) score += 18;
    else if (primary.includes(token) || code.includes(token)) score += 12;
    else if (context.includes(token)) score += 6;
  }
  return score;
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
  onOpenCommandPalette,
  onLogout,
}: SidebarProps) {
  const router = useRouter();
  const { canAccessNavItem, filterModuleGroups, getDynamicLabel } = useAccess();
  const { totalChatUnread } = useRealtime();

  const {
    sidebarWidth,
    isResizing,
    willSnapCollapse,
    startResize,
    resetWidth,
    expandedNodes,
    setExpandedNodes,
    collapsedSections,
    handleToggleNode,
    handleToggleSection,
    anyExpanded,
    handleExpandAll,
    handleCollapseAll,
    focusedModuleKey,
    setFocusedModuleKey,
    displayPrefs,
    updateDisplayPrefs,
    pinnedHrefSet,
    visiblePinned,
    visibleRecent,
    togglePin,
    reorderPin,
    movePinByDelta,
    clearRecent,
  } = useSidebarState(pathname, collapsed, onToggleCollapsed, user?.user_no);

  const [menuQuery, setMenuQuery] = useState("");
  const [searchCategory, setSearchCategory] = useState<SidebarSearchCategory>("all");
  const [activeTab, setActiveTab] = useState<SidebarViewTab>("menu");
  const [pendingHref, setPendingHref] = useState<string | null>(null);
  const [highlightedIndex, setHighlightedIndex] = useState(0);
  const [scrollFade, setScrollFade] = useState({ top: false, bottom: false });
  const [flyout, setFlyout] = useState<FlyoutAnchorState | null>(null);

  const searchInputRef = useRef<HTMLInputElement>(null);
  const mobileSearchInputRef = useRef<HTMLInputElement>(null);
  const desktopScrollRef = useRef<HTMLDivElement>(null);
  const flyoutCloseTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const deferredQuery = useDeferredValue(menuQuery);
  const trimmedQuery = deferredQuery.trim();
  const isSearching = trimmedQuery.length > 0;

  // Clear optimistic pending selection once route transitions (or safety timeout if aborted)
  useEffect(() => {
    setPendingHref(null);
  }, [pathname]);

  useEffect(() => {
    if (!pendingHref) return;
    const timer = setTimeout(() => setPendingHref(null), 5000);
    return () => clearTimeout(timer);
  }, [pendingHref]);

  const activePath = pendingHref ?? pathname;

  // Reset search highlight & category when query changes
  useEffect(() => {
    setHighlightedIndex(0);
    setSearchCategory("all");
  }, [trimmedQuery]);

  // Dismiss collapsed flyout whenever expanding sidebar or navigating
  useEffect(() => {
    if (!collapsed) setFlyout(null);
  }, [collapsed, pathname]);

  // Clean up flyout timer on unmount
  useEffect(() => {
    return () => {
      if (flyoutCloseTimerRef.current) clearTimeout(flyoutCloseTimerRef.current);
    };
  }, []);

  // Global Ctrl+/ shortcut to focus sidebar menu search
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key === "/") {
        e.preventDefault();
        if (collapsed) {
          onToggleCollapsed();
          setTimeout(() => searchInputRef.current?.focus(), 290);
        } else {
          searchInputRef.current?.focus();
          searchInputRef.current?.select();
        }
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [collapsed, onToggleCollapsed]);

  const handleShowFlyout = useCallback((state: FlyoutAnchorState) => {
    if (flyoutCloseTimerRef.current) {
      clearTimeout(flyoutCloseTimerRef.current);
      flyoutCloseTimerRef.current = null;
    }
    setFlyout(state);
  }, []);

  const handleKeepFlyoutOpen = useCallback(() => {
    if (flyoutCloseTimerRef.current) {
      clearTimeout(flyoutCloseTimerRef.current);
      flyoutCloseTimerRef.current = null;
    }
  }, []);

  const handleScheduleCloseFlyout = useCallback(() => {
    if (flyoutCloseTimerRef.current) clearTimeout(flyoutCloseTimerRef.current);
    flyoutCloseTimerRef.current = setTimeout(() => {
      setFlyout(null);
    }, 140);
  }, []);

  const handleCloseFlyoutImmediate = useCallback(() => {
    if (flyoutCloseTimerRef.current) clearTimeout(flyoutCloseTimerRef.current);
    setFlyout(null);
  }, []);

  // Multi-token ranked instant search across permitted modules, links, and ERP screens (including hyphen-insensitive T-codes)
  const allSearchMatches = useMemo<SidebarSearchMatch[]>(() => {
    if (!isSearching) return [];
    const tokens = trimmedQuery
      .toLowerCase()
      .split(/\s+/)
      .map((t) => t.trim())
      .filter(Boolean);
    if (tokens.length === 0) return [];

    const scored: Array<{ score: number; match: SidebarSearchMatch }> = [];

    for (const item of NAV_ITEMS) {
      if (!canAccessNavItem(item)) continue;
      const displayLabel = getDynamicLabel(item.href, item.label);
      const moduleDef = item.moduleKey ? ERP_MODULE_MAP[item.moduleKey] : undefined;

      const navScore = scoreMultiTokenMatch(
        tokens,
        displayLabel,
        moduleDef?.code ?? "",
        `${item.section} ${item.desc} ${moduleDef?.tagline ?? ""}`
      );

      if (navScore > 0) {
        scored.push({
          score: navScore,
          match: {
            id: `nav:${item.href}`,
            href: item.href,
            label: displayLabel,
            breadcrumb: moduleDef ? `${item.section} › Module Overview` : item.section,
            code: moduleDef?.code,
            description: item.desc,
            icon: item.icon,
            moduleKey: item.moduleKey,
            isScreen: false,
            category: "modules",
          },
        });
      }

      if (!moduleDef) continue;

      const groups = filterModuleGroups(moduleDef);
      for (const group of groups) {
        const pushScreen = (
          screen: {
            href: string;
            label: string;
            code: string;
            description: string;
            category: "setup" | "transaction" | "reports";
          },
          subLabel?: string
        ) => {
          const screenScore = scoreMultiTokenMatch(
            tokens,
            screen.label,
            screen.code,
            `${moduleDef.label} ${moduleDef.shortLabel} ${moduleDef.code} ${group.label} ${subLabel ?? ""} ${screen.description}`
          );

          if (screenScore > 0) {
            const breadcrumb = subLabel
              ? `${moduleDef.shortLabel} › ${group.label} › ${subLabel}`
              : `${moduleDef.shortLabel} › ${group.label}`;

            scored.push({
              score: screenScore + 5,
              match: {
                id: `scr:${screen.href}`,
                href: screen.href,
                label: screen.label,
                breadcrumb,
                code: screen.code,
                description: screen.description,
                icon: item.icon,
                moduleKey: item.moduleKey,
                isScreen: true,
                category: screen.category === "reports" ? "reports" : "forms",
              },
            });
          }
        };

        if (group.subGroups) {
          for (const sub of group.subGroups) {
            for (const screen of sub.items) {
              pushScreen(screen, sub.label);
            }
          }
        }
        if (group.items) {
          for (const screen of group.items) {
            pushScreen(screen);
          }
        }
      }
    }

    return scored
      .sort((a, b) => b.score - a.score || a.match.label.localeCompare(b.match.label))
      .slice(0, 40)
      .map((entry) => entry.match);
  }, [canAccessNavItem, filterModuleGroups, getDynamicLabel, isSearching, trimmedQuery]);

  const searchCategoryCounts = useMemo<Record<SidebarSearchCategory, number>>(() => {
    const counts: Record<SidebarSearchCategory, number> = {
      all: allSearchMatches.length,
      forms: 0,
      reports: 0,
      modules: 0,
    };
    for (const m of allSearchMatches) {
      counts[m.category] += 1;
    }
    return counts;
  }, [allSearchMatches]);

  const filteredSearchMatches = useMemo(
    () =>
      searchCategory === "all"
        ? allSearchMatches
        : allSearchMatches.filter((m) => m.category === searchCategory),
    [allSearchMatches, searchCategory]
  );

  // Resolve focused module data cleanly with RBAC
  const focusedModuleData = useMemo(() => {
    if (!focusedModuleKey) return null;
    const mod = ERP_MODULE_MAP[focusedModuleKey];
    if (!mod) return null;
    const groups = filterModuleGroups(mod);
    if (groups.length === 0) return null;
    return { moduleDef: mod, groups };
  }, [filterModuleGroups, focusedModuleKey]);

  // Smooth scroll top/bottom fade indicators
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
    const timer = setTimeout(updateScrollFade, 260);
    return () => {
      ro.disconnect();
      clearTimeout(timer);
    };
  }, [
    collapsed,
    expandedNodes,
    collapsedSections,
    focusedModuleKey,
    menuQuery,
    activeTab,
    updateScrollFade,
  ]);

  const handleSelectHref = useCallback(
    (href: string, moduleKey?: string) => {
      setPendingHref(href);
      if (moduleKey && !collapsed) {
        if (href === pathname) {
          handleToggleNode(moduleKey);
        } else {
          setExpandedNodes((prev) =>
            prev[moduleKey] ? prev : { ...prev, [moduleKey]: true }
          );
        }
      }
    },
    [collapsed, handleToggleNode, pathname, setExpandedNodes]
  );

  const handleSelectSearchMatch = useCallback(
    (match: SidebarSearchMatch, closeMobile = false) => {
      handleSelectHref(match.href, match.moduleKey);
      setMenuQuery("");
      setActiveTab("menu");
      if (closeMobile) onCloseMobile();
    },
    [handleSelectHref, onCloseMobile]
  );

  const handleSearchKeyDown = useCallback(
    (e: React.KeyboardEvent<HTMLInputElement>, closeMobile = false) => {
      if (e.key === "Escape") {
        if (menuQuery) {
          e.preventDefault();
          setMenuQuery("");
        } else {
          e.currentTarget.blur();
        }
        return;
      }

      if (!isSearching || filteredSearchMatches.length === 0) return;

      if (e.key === "ArrowDown") {
        e.preventDefault();
        setHighlightedIndex((prev) => (prev + 1) % filteredSearchMatches.length);
      } else if (e.key === "ArrowUp") {
        e.preventDefault();
        setHighlightedIndex(
          (prev) => (prev - 1 + filteredSearchMatches.length) % filteredSearchMatches.length
        );
      } else if (e.key === "Enter") {
        e.preventDefault();
        const target =
          filteredSearchMatches[highlightedIndex] ?? filteredSearchMatches[0];
        if (target) {
          handleSelectSearchMatch(target, closeMobile);
          router.push(target.href);
        }
      }
    },
    [
      filteredSearchMatches,
      handleSelectSearchMatch,
      highlightedIndex,
      isSearching,
      menuQuery,
      router,
    ]
  );

  const badges = useMemo(
    () => ({ devices: stats.devices, events: stats.events, chat: totalChatUnread }),
    [stats.devices, stats.events, totalChatUnread]
  );

  const renderControlDeck = (isMobile: boolean) => {
    const tabLayoutId = isMobile ? "mobileSidebarTabPill" : "desktopSidebarTabPill";

    return (
      <div
        className={`shrink-0 py-2 border-b border-slate-200/70 dark:border-emerald-300/[0.08] bg-slate-50/50 dark:bg-emerald-300/[0.015] transition-[padding] duration-200 ${
          collapsed && !isMobile ? "px-2 flex flex-col items-center gap-1" : "px-2.5 space-y-2"
        }`}
      >
        {collapsed && !isMobile ? (
          <>
            <button
              type="button"
              onClick={() => {
                onToggleCollapsed();
                setTimeout(() => searchInputRef.current?.focus(), 290);
              }}
              onMouseEnter={(e) =>
                handleShowFlyout({
                  rect: e.currentTarget.getBoundingClientRect(),
                  kind: "tooltip",
                  label: "Filter Navigation",
                  description: "Search screens, modules & T-codes",
                  shortcut: "Ctrl+/",
                })
              }
              onMouseLeave={handleScheduleCloseFlyout}
              onFocus={(e) =>
                handleShowFlyout({
                  rect: e.currentTarget.getBoundingClientRect(),
                  kind: "tooltip",
                  label: "Filter Navigation",
                  description: "Search screens, modules & T-codes",
                  shortcut: "Ctrl+/",
                })
              }
              onBlur={handleScheduleCloseFlyout}
              aria-label="Search sidebar menu"
              className="h-9 w-10 rounded-xl bg-white/90 dark:bg-emerald-300/[0.05] border border-slate-200/80 dark:border-emerald-300/[0.11] hover:border-indigo-300 dark:hover:border-emerald-400/35 text-slate-500 dark:text-emerald-200/70 hover:text-indigo-600 dark:hover:text-emerald-300 flex items-center justify-center shadow-xs transition active:scale-95"
            >
              <Search className="h-4 w-4" />
            </button>

            <div className="flex items-center gap-1">
              <button
                type="button"
                onMouseEnter={(e) =>
                  handleShowFlyout({
                    rect: e.currentTarget.getBoundingClientRect(),
                    kind: "pinned",
                  })
                }
                onMouseLeave={handleScheduleCloseFlyout}
                onFocus={(e) =>
                  handleShowFlyout({
                    rect: e.currentTarget.getBoundingClientRect(),
                    kind: "pinned",
                  })
                }
                onBlur={handleScheduleCloseFlyout}
                aria-label="Pinned shortcuts"
                className="relative h-7 w-7 rounded-lg text-slate-400 dark:text-emerald-200/55 hover:text-amber-500 dark:hover:text-amber-300 hover:bg-white dark:hover:bg-emerald-300/[0.08] flex items-center justify-center transition"
              >
                <Star
                  className={`h-3.5 w-3.5 ${
                    visiblePinned.length > 0
                      ? "text-amber-500 dark:text-amber-400 fill-current"
                      : ""
                  }`}
                />
              </button>

              <button
                type="button"
                onMouseEnter={(e) =>
                  handleShowFlyout({
                    rect: e.currentTarget.getBoundingClientRect(),
                    kind: "recent",
                  })
                }
                onMouseLeave={handleScheduleCloseFlyout}
                onFocus={(e) =>
                  handleShowFlyout({
                    rect: e.currentTarget.getBoundingClientRect(),
                    kind: "recent",
                  })
                }
                onBlur={handleScheduleCloseFlyout}
                aria-label="Recently visited"
                className="h-7 w-7 rounded-lg text-slate-400 dark:text-emerald-200/55 hover:text-indigo-600 dark:hover:text-emerald-200 hover:bg-white dark:hover:bg-emerald-300/[0.08] flex items-center justify-center transition"
              >
                <Clock className="h-3.5 w-3.5" />
              </button>
            </div>
          </>
        ) : (
          <>
            {/* Search Input + Expand/Collapse Control */}
            <div className="flex items-center gap-1.5">
              <div className="relative group flex-1 min-w-0">
                <Search className="h-3.5 w-3.5 text-slate-400 dark:text-emerald-300/60 group-focus-within:text-indigo-600 dark:group-focus-within:text-emerald-300 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none transition-colors" />
                <input
                  ref={isMobile ? mobileSearchInputRef : searchInputRef}
                  type="text"
                  value={menuQuery}
                  onChange={(e) => setMenuQuery(e.target.value)}
                  onKeyDown={(e) => handleSearchKeyDown(e, isMobile)}
                  placeholder="Filter menu or T-code..."
                  aria-label="Search sidebar menu"
                  className="w-full rounded-xl border border-slate-200/90 dark:border-emerald-300/[0.12] bg-white dark:bg-[#071813] pl-8 pr-10 py-1.5 text-[12px] text-slate-900 dark:text-emerald-50 placeholder:text-slate-400 dark:placeholder:text-emerald-200/45 focus:border-indigo-400 dark:focus:border-emerald-400/60 focus:ring-2 focus:ring-indigo-500/15 dark:focus:ring-emerald-400/15 focus:outline-none transition-all shadow-xs"
                />
                {menuQuery ? (
                  <button
                    type="button"
                    onClick={() => setMenuQuery("")}
                    aria-label="Clear menu search"
                    className="absolute right-2 top-1/2 -translate-y-1/2 p-0.5 rounded-md text-slate-400 hover:text-slate-700 dark:text-emerald-200/55 dark:hover:text-emerald-100 hover:bg-slate-100 dark:hover:bg-emerald-300/[0.10] transition active:scale-90"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                ) : (
                  <kbd className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 rounded border border-slate-200/80 dark:border-emerald-300/15 bg-slate-50 dark:bg-emerald-300/[0.06] px-1 py-0.5 text-[9px] font-mono text-slate-400 dark:text-emerald-200/55">
                    ^/
                  </kbd>
                )}
              </div>

              {!isSearching && activeTab === "menu" && !focusedModuleData && (
                <button
                  type="button"
                  onClick={anyExpanded ? handleCollapseAll : handleExpandAll}
                  title={anyExpanded ? "Collapse all branches" : "Expand all branches"}
                  aria-label={anyExpanded ? "Collapse all branches" : "Expand all branches"}
                  className="h-[32px] w-[32px] rounded-xl border border-slate-200/90 dark:border-emerald-300/[0.12] bg-white dark:bg-[#071813] hover:border-indigo-300 dark:hover:border-emerald-400/45 text-slate-500 dark:text-emerald-200/65 hover:text-indigo-600 dark:hover:text-emerald-200 flex items-center justify-center shrink-0 shadow-xs transition active:scale-95"
                >
                  {anyExpanded ? (
                    <ChevronsDownUp className="h-3.5 w-3.5" />
                  ) : (
                    <ChevronsUpDown className="h-3.5 w-3.5" />
                  )}
                </button>
              )}
            </div>

            {/* Animated Segmented Switcher: Menu | Pinned | Recent */}
            {!isSearching && (
              <div
                role="tablist"
                aria-label="Navigation view"
                className="grid grid-cols-3 gap-0.5 rounded-xl bg-slate-200/55 dark:bg-emerald-300/[0.05] p-0.5 border border-slate-200/65 dark:border-emerald-300/[0.07]"
              >
                {(
                  [
                    { id: "menu" as const, label: "Menu", icon: LayoutGrid, count: 0 },
                    {
                      id: "pinned" as const,
                      label: "Pinned",
                      icon: Star,
                      count: visiblePinned.length,
                    },
                    {
                      id: "recent" as const,
                      label: "Recent",
                      icon: Clock,
                      count: visibleRecent.length,
                    },
                  ] as const
                ).map((tab) => {
                  const active = activeTab === tab.id;
                  const TabIcon = tab.icon;
                  return (
                    <button
                      key={tab.id}
                      role="tab"
                      type="button"
                      aria-selected={active}
                      onClick={() => {
                        setActiveTab(tab.id);
                        if (tab.id !== "menu") setFocusedModuleKey(null);
                      }}
                      className={`relative inline-flex items-center justify-center gap-1 rounded-[9px] px-1 py-1 text-[10.5px] font-semibold transition-colors whitespace-nowrap ${
                        active
                          ? "text-indigo-700 dark:text-emerald-100"
                          : "text-slate-500 dark:text-emerald-200/55 hover:text-slate-800 dark:hover:text-emerald-100"
                      }`}
                    >
                      {active && (
                        <motion.span
                          layoutId={tabLayoutId}
                          transition={SPRING_SNAPPY}
                          className="absolute inset-0 rounded-[9px] bg-white dark:bg-[#0c261e] shadow-xs ring-1 ring-slate-200/80 dark:ring-emerald-400/25"
                        />
                      )}
                      <TabIcon
                        className={`relative z-10 h-3 w-3 shrink-0 ${
                          tab.id === "pinned" && active
                            ? "text-amber-500 dark:text-amber-300 fill-current"
                            : ""
                        }`}
                      />
                      <span className="relative z-10">{tab.label}</span>
                      {tab.count > 0 && (
                        <span
                          className={`relative z-10 rounded-full px-1 text-[8.5px] font-mono leading-tight tabular-nums ${
                            active
                              ? "bg-indigo-100/90 dark:bg-emerald-400/20 text-indigo-700 dark:text-emerald-200"
                              : "bg-slate-200/80 dark:bg-emerald-300/[0.10] text-slate-500 dark:text-emerald-200/60"
                          }`}
                        >
                          {tab.count}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            )}
          </>
        )}
      </div>
    );
  };

  const renderBody = (isMobile: boolean) => {
    const isRailCollapsed = collapsed && !isMobile;

    if (!isRailCollapsed && isSearching) {
      return (
        <SidebarSearchResults
          query={trimmedQuery}
          matches={filteredSearchMatches}
          allCategoryCounts={searchCategoryCounts}
          selectedCategory={searchCategory}
          highlightedIndex={highlightedIndex}
          activePath={activePath}
          pinnedHrefSet={pinnedHrefSet}
          onSelectCategory={(cat) => {
            setSearchCategory(cat);
            setHighlightedIndex(0);
          }}
          onHoverIndex={setHighlightedIndex}
          onSelect={(match) => handleSelectSearchMatch(match, isMobile)}
          onTogglePin={togglePin}
          onOpenCommandPalette={
            onOpenCommandPalette
              ? () => {
                  setMenuQuery("");
                  if (isMobile) onCloseMobile();
                  onOpenCommandPalette();
                }
              : undefined
          }
        />
      );
    }

    if (!isRailCollapsed && activeTab === "pinned") {
      return (
        <SidebarPinnedView
          items={visiblePinned}
          activePath={activePath}
          onSelectHref={(href) => handleSelectHref(href)}
          onTogglePin={togglePin}
          onReorderPin={reorderPin}
          onMovePinByDelta={movePinByDelta}
          onNavigate={isMobile ? onCloseMobile : undefined}
        />
      );
    }

    if (!isRailCollapsed && activeTab === "recent") {
      return (
        <SidebarRecentView
          items={visibleRecent}
          activePath={activePath}
          pinnedHrefSet={pinnedHrefSet}
          onSelectHref={(href) => handleSelectHref(href)}
          onTogglePin={togglePin}
          onClearRecent={clearRecent}
          onNavigate={isMobile ? onCloseMobile : undefined}
        />
      );
    }

    if (!isRailCollapsed && focusedModuleData) {
      return (
        <SidebarModuleFocus
          moduleDef={focusedModuleData.moduleDef}
          groups={focusedModuleData.groups}
          activePath={activePath}
          pinnedHrefSet={pinnedHrefSet}
          showTCodes={displayPrefs.showTCodes}
          onBack={() => setFocusedModuleKey(null)}
          onSelectHref={handleSelectHref}
          onTogglePin={togglePin}
          onNavigate={isMobile ? onCloseMobile : undefined}
        />
      );
    }

    return (
      <SidebarNavTree
        activePath={activePath}
        collapsed={isRailCollapsed}
        sidebarWidth={isMobile ? 292 : sidebarWidth}
        showTCodes={displayPrefs.showTCodes}
        badges={badges}
        layoutId={isMobile ? "mobileActiveNav" : "desktopActiveNav"}
        expandedNodes={expandedNodes}
        collapsedSections={collapsedSections}
        pinnedItems={visiblePinned}
        pinnedHrefSet={pinnedHrefSet}
        scrollContainerRef={isMobile ? undefined : desktopScrollRef}
        onToggleNode={handleToggleNode}
        onToggleSection={handleToggleSection}
        onFocusModule={(modKey) => setFocusedModuleKey(modKey)}
        onSelectHref={handleSelectHref}
        onTogglePin={togglePin}
        onOpenPinnedTab={() => setActiveTab("pinned")}
        onShowFlyout={isRailCollapsed ? handleShowFlyout : undefined}
        onScheduleCloseFlyout={isRailCollapsed ? handleScheduleCloseFlyout : undefined}
        onNavigate={isMobile ? onCloseMobile : undefined}
      />
    );
  };

  return (
    <>
      {/* Desktop Resizable & Collapsible Enterprise Rail */}
      <aside
        data-resizing={isResizing ? "true" : "false"}
        style={{ width: collapsed ? COLLAPSED_SIDEBAR_WIDTH : sidebarWidth }}
        aria-label="Primary workspace navigation"
        className="sidebar-rail relative hidden lg:flex flex-col shrink-0 sticky top-0 h-screen bg-gradient-to-b from-white via-white to-slate-50/70 dark:from-[#061511] dark:via-[#05110e] dark:to-[#040e0b] backdrop-blur-2xl border-r border-slate-200/80 dark:border-emerald-300/[0.09] shadow-[4px_0_24px_-16px_rgba(15,23,42,0.10)] dark:shadow-[4px_0_28px_-14px_rgba(0,0,0,0.65)] z-30"
      >
        <SidebarHeader
          collapsed={collapsed}
          user={user}
          stats={stats}
          displayPrefs={displayPrefs}
          onUpdateDisplayPrefs={updateDisplayPrefs}
          onToggleCollapsed={onToggleCollapsed}
        />

        {renderControlDeck(false)}

        {/* Scrollable Navigation Viewport with Edge Fades */}
        <div className="relative flex-1 min-h-0 flex flex-col">
          {!collapsed && (
            <div
              aria-hidden="true"
              className={`pointer-events-none absolute inset-x-0 top-0 h-4 z-10 bg-gradient-to-b from-white dark:from-[#061511] to-transparent transition-opacity duration-200 ${
                scrollFade.top ? "opacity-100" : "opacity-0"
              }`}
            />
          )}

          <div
            ref={desktopScrollRef}
            onScroll={() => {
              updateScrollFade();
              if (collapsed && flyout) setFlyout(null);
            }}
            className={`flex-1 py-2.5 overflow-y-auto ${
              collapsed ? "px-2 no-scrollbar" : "px-2.5 sidebar-scroll"
            }`}
          >
            {renderBody(false)}
          </div>

          {!collapsed && (
            <div
              aria-hidden="true"
              className={`pointer-events-none absolute inset-x-0 bottom-0 h-4 z-10 bg-gradient-to-t from-slate-50/90 dark:from-[#040e0b] to-transparent transition-opacity duration-200 ${
                scrollFade.bottom ? "opacity-100" : "opacity-0"
              }`}
            />
          )}
        </div>

        <SidebarFooter
          collapsed={collapsed}
          user={user}
          onToggleCollapsed={onToggleCollapsed}
          onOpenShortcuts={onOpenShortcuts}
          onLogout={onLogout}
          onShowFlyout={collapsed ? handleShowFlyout : undefined}
          onScheduleCloseFlyout={collapsed ? handleScheduleCloseFlyout : undefined}
        />

        {/* Drag-to-Resize Handle with Snap-to-Collapse Cue */}
        {!collapsed && (
          <div
            role="separator"
            aria-orientation="vertical"
            aria-label="Resize navigation sidebar (drag far left to collapse, double-click to reset)"
            title="Drag to resize · Drag left to collapse · Double-click to reset"
            onMouseDown={startResize}
            onDoubleClick={resetWidth}
            className="group/resizer absolute top-0 bottom-0 -right-[4px] w-[8px] cursor-col-resize z-40 flex items-center justify-center"
          >
            <span
              className={`h-full w-[2px] transition-colors duration-150 ${
                willSnapCollapse
                  ? "bg-amber-500 dark:bg-amber-400"
                  : isResizing
                  ? "bg-indigo-500 dark:bg-emerald-400"
                  : "bg-transparent group-hover/resizer:bg-indigo-400/70 dark:group-hover/resizer:bg-emerald-400/55"
              }`}
            />
            <span
              className={`pointer-events-none absolute top-1/2 -translate-y-1/2 h-8 w-1 rounded-full transition-all duration-150 ${
                willSnapCollapse
                  ? "bg-amber-500 dark:bg-amber-400 scale-y-110 opacity-100"
                  : isResizing
                  ? "bg-indigo-500 dark:bg-emerald-400 opacity-100"
                  : "bg-slate-300 dark:bg-emerald-300/40 opacity-0 group-hover/resizer:opacity-100"
              }`}
            />
          </div>
        )}
      </aside>

      {/* Portal-Positioned Smart Flyout & Tooltips for Collapsed Rail */}
      <CollapsedFlyoutPortal
        flyout={collapsed ? flyout : null}
        activePath={activePath}
        pinnedItems={visiblePinned}
        recentItems={visibleRecent}
        pinnedHrefSet={pinnedHrefSet}
        showTCodes={displayPrefs.showTCodes}
        onKeepOpen={handleKeepFlyoutOpen}
        onScheduleClose={handleScheduleCloseFlyout}
        onSelectHref={handleSelectHref}
        onTogglePin={togglePin}
        onClearRecent={clearRecent}
        onCloseImmediate={handleCloseFlyoutImmediate}
      />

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
              initial={{ x: -300, opacity: 0.92 }}
              animate={{ x: 0, opacity: 1, transition: APPLE_SHEET_SPRING }}
              exit={{
                x: -300,
                opacity: 0.92,
                transition: { duration: 0.22, ease: APPLE_EASE },
              }}
              aria-label="Mobile workspace navigation"
              className="fixed inset-y-0 left-0 z-50 w-[296px] max-w-[86vw] bg-gradient-to-b from-white via-white to-slate-50/70 dark:from-[#061511] dark:via-[#05110e] dark:to-[#040e0b] backdrop-blur-2xl border-r border-slate-200/80 dark:border-emerald-300/[0.11] shadow-2xl flex flex-col lg:hidden will-change-transform"
            >
              <SidebarHeader
                collapsed={false}
                user={user}
                stats={stats}
                displayPrefs={displayPrefs}
                onUpdateDisplayPrefs={updateDisplayPrefs}
                onToggleCollapsed={onToggleCollapsed}
                onNavigate={onCloseMobile}
                mobileCloseButton={
                  <button
                    type="button"
                    onClick={onCloseMobile}
                    aria-label="Close navigation menu"
                    className="ml-1 h-7 w-7 rounded-lg text-slate-400 dark:text-emerald-200/60 hover:text-slate-700 dark:hover:text-emerald-100 hover:bg-slate-100 dark:hover:bg-emerald-300/[0.08] flex items-center justify-center active:scale-95 transition shrink-0"
                  >
                    <X className="h-4 w-4" />
                  </button>
                }
              />

              {renderControlDeck(true)}

              <div className="px-2.5 py-2.5 flex-1 overflow-y-auto sidebar-scroll">
                {renderBody(true)}
              </div>

              <SidebarFooter
                collapsed={false}
                user={user}
                onOpenShortcuts={onOpenShortcuts}
                onLogout={onLogout}
                onNavigate={onCloseMobile}
              />
            </motion.aside>
          </>
        )}
      </AnimatePresence>
    </>
  );
}
