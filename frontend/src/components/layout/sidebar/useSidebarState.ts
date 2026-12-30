"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { isActivePath, NAV_ITEMS, NAV_SECTIONS, type NavItem } from "@/config/navigation";
import { ERP_MODULES, ERP_MODULE_MAP, findErpScreenByPath } from "@/modules/shared/registry";
import { useAccess } from "@/providers/AccessProvider";
import type {
  FocusedModuleKey,
  PinnedNavEntry,
  RecentNavEntry,
  SidebarDisplayPrefs,
} from "./types";

const WIDTH_STORAGE_KEY = "novaerp_sidebar_width_v2";
const PINS_STORAGE_KEY = "novaerp_sidebar_pins_v2";
const RECENT_STORAGE_KEY = "novaerp_sidebar_recent_v2";
const SECTIONS_STORAGE_KEY = "novaerp_sidebar_sections_v2";
const PREFS_STORAGE_KEY = "novaerp_sidebar_prefs_v3";

export const DEFAULT_SIDEBAR_WIDTH = 276;
export const MIN_SIDEBAR_WIDTH = 244;
export const MAX_SIDEBAR_WIDTH = 380;
export const COLLAPSED_SIDEBAR_WIDTH = 68;
const SNAP_COLLAPSE_THRESHOLD = 176;

const MAX_RECENT_ITEMS = 10;

const DEFAULT_PREFS: SidebarDisplayPrefs = {
  showTCodes: true,
  accordionMode: false,
};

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
const TOP_MODULE_KEYS = new Set<string>(ERP_MODULES.map((m) => m.key));

function safeReadJson<T>(key: string, fallback: T): T {
  if (typeof window === "undefined") return fallback;
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function buildInitialExpanded(pathname: string): Record<string, boolean> {
  const initial: Record<string, boolean> = {};
  for (const item of NAV_ITEMS) {
    if (item.moduleKey && isActivePath(pathname, item.href)) {
      initial[item.moduleKey] = true;
      const mod = ERP_MODULE_MAP[item.moduleKey];
      if (mod) {
        for (const g of mod.groups) {
          if (g.items?.some((s) => s.href === pathname)) {
            initial[`${item.moduleKey}:${g.key}`] = true;
          }
        }
      }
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
}

export function useSidebarState(
  pathname: string,
  collapsed: boolean,
  onToggleCollapsed: () => void,
  userNo?: number
) {
  const { canAccessPath, getDynamicLabel } = useAccess();

  const scopeSuffix = userNo ? `_${userNo}` : "";
  const pinsKey = `${PINS_STORAGE_KEY}${scopeSuffix}`;
  const recentKey = `${RECENT_STORAGE_KEY}${scopeSuffix}`;

  // Resizable desktop sidebar width + snap-to-collapse preview state
  const [sidebarWidth, setSidebarWidth] = useState<number>(DEFAULT_SIDEBAR_WIDTH);
  const [isResizing, setIsResizing] = useState(false);
  const [willSnapCollapse, setWillSnapCollapse] = useState(false);

  // Tree node expansion state
  const [expandedNodes, setExpandedNodes] = useState<Record<string, boolean>>(() =>
    buildInitialExpanded(pathname)
  );
  const skipAutoExpandRef = useRef(false);

  // Collapsible section state (Operations / Intelligence / Governance)
  const [collapsedSections, setCollapsedSections] = useState<Record<string, boolean>>({});

  // Module Focus Drill-Down state
  const [focusedModuleKey, setFocusedModuleKey] = useState<FocusedModuleKey>(null);

  // Enterprise display preferences
  const [displayPrefs, setDisplayPrefs] = useState<SidebarDisplayPrefs>(DEFAULT_PREFS);

  // Pinned & Recent items
  const [pinnedItems, setPinnedItems] = useState<PinnedNavEntry[]>([]);
  const [recentItems, setRecentItems] = useState<RecentNavEntry[]>([]);
  const [hydrated, setHydrated] = useState(false);

  // Hydrate persisted client preferences
  useEffect(() => {
    const savedWidth = Number(window.localStorage.getItem(WIDTH_STORAGE_KEY));
    if (
      !Number.isNaN(savedWidth) &&
      savedWidth >= MIN_SIDEBAR_WIDTH &&
      savedWidth <= MAX_SIDEBAR_WIDTH
    ) {
      setSidebarWidth(savedWidth);
    }
    setCollapsedSections(safeReadJson<Record<string, boolean>>(SECTIONS_STORAGE_KEY, {}));
    setPinnedItems(safeReadJson<PinnedNavEntry[]>(pinsKey, []));
    setRecentItems(safeReadJson<RecentNavEntry[]>(recentKey, []));
    const savedPrefs = safeReadJson<Partial<SidebarDisplayPrefs>>(PREFS_STORAGE_KEY, {});
    setDisplayPrefs({ ...DEFAULT_PREFS, ...savedPrefs });
    setHydrated(true);
  }, [pinsKey, recentKey]);

  const updateDisplayPrefs = useCallback((patch: Partial<SidebarDisplayPrefs>) => {
    setDisplayPrefs((prev) => {
      const next = { ...prev, ...patch };
      try {
        window.localStorage.setItem(PREFS_STORAGE_KEY, JSON.stringify(next));
      } catch {}
      return next;
    });
  }, []);

  // Auto-expand active route path when pathname changes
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
          const mod = ERP_MODULE_MAP[item.moduleKey];
          if (mod) {
            for (const g of mod.groups) {
              if (g.items?.some((s) => s.href === pathname)) {
                keysToOpen.push(`${item.moduleKey}:${g.key}`);
              }
            }
          }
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

  // Clear focused module when collapsing the rail
  useEffect(() => {
    if (collapsed) setFocusedModuleKey(null);
  }, [collapsed]);

  // Track recently visited routes automatically
  useEffect(() => {
    if (!hydrated || !pathname || pathname === "/login") return;

    const erpMatch = findErpScreenByPath(pathname);
    let label = "";
    let code: string | undefined;
    let moduleLabel: string | undefined;

    if (erpMatch?.screen) {
      label = getDynamicLabel(erpMatch.screen.href, erpMatch.screen.label);
      code = erpMatch.screen.code;
      moduleLabel = erpMatch.moduleDef.shortLabel;
    } else if (erpMatch?.moduleDef) {
      label = getDynamicLabel(erpMatch.moduleDef.href, erpMatch.moduleDef.label);
      code = erpMatch.moduleDef.code;
      moduleLabel = "Module";
    } else {
      const navMatch = NAV_ITEMS.find((n) => n.href === pathname);
      if (navMatch) {
        label = getDynamicLabel(navMatch.href, navMatch.label);
        moduleLabel = navMatch.section;
      }
    }

    if (!label) return;

    setRecentItems((prev) => {
      const filtered = prev.filter((r) => r.href !== pathname);
      const next: RecentNavEntry[] = [
        { href: pathname, label, code, moduleLabel, visitedAt: Date.now() },
        ...filtered,
      ].slice(0, MAX_RECENT_ITEMS);
      try {
        window.localStorage.setItem(recentKey, JSON.stringify(next));
      } catch {}
      return next;
    });
  }, [getDynamicLabel, hydrated, pathname, recentKey]);

  // Pin / Unpin & Reorder
  const pinnedHrefSet = useMemo(() => new Set(pinnedItems.map((p) => p.href)), [pinnedItems]);

  const togglePin = useCallback(
    (entry: { href: string; label: string; code?: string; moduleLabel?: string }) => {
      setPinnedItems((prev) => {
        const exists = prev.some((p) => p.href === entry.href);
        const next = exists
          ? prev.filter((p) => p.href !== entry.href)
          : [{ ...entry, pinnedAt: Date.now() }, ...prev];
        try {
          window.localStorage.setItem(pinsKey, JSON.stringify(next));
        } catch {}
        return next;
      });
    },
    [pinsKey]
  );

  const reorderPin = useCallback(
    (fromHref: string, toHref: string) => {
      if (fromHref === toHref) return;
      setPinnedItems((prev) => {
        const fromIdx = prev.findIndex((p) => p.href === fromHref);
        const toIdx = prev.findIndex((p) => p.href === toHref);
        if (fromIdx === -1 || toIdx === -1) return prev;
        const next = [...prev];
        const [moved] = next.splice(fromIdx, 1);
        next.splice(toIdx, 0, moved);
        try {
          window.localStorage.setItem(pinsKey, JSON.stringify(next));
        } catch {}
        return next;
      });
    },
    [pinsKey]
  );

  const movePinByDelta = useCallback(
    (href: string, delta: -1 | 1) => {
      setPinnedItems((prev) => {
        const idx = prev.findIndex((p) => p.href === href);
        const targetIdx = idx + delta;
        if (idx === -1 || targetIdx < 0 || targetIdx >= prev.length) return prev;
        const next = [...prev];
        const [moved] = next.splice(idx, 1);
        next.splice(targetIdx, 0, moved);
        try {
          window.localStorage.setItem(pinsKey, JSON.stringify(next));
        } catch {}
        return next;
      });
    },
    [pinsKey]
  );

  const clearRecent = useCallback(() => {
    setRecentItems([]);
    try {
      window.localStorage.removeItem(recentKey);
    } catch {}
  }, [recentKey]);

  // Filter pinned & recent by current RBAC access & apply dynamic labels
  const visiblePinned = useMemo(
    () =>
      pinnedItems
        .filter((item) => canAccessPath(item.href))
        .map((item) => ({
          ...item,
          label: getDynamicLabel(item.href, item.label),
        })),
    [canAccessPath, getDynamicLabel, pinnedItems]
  );

  const visibleRecent = useMemo(
    () =>
      recentItems
        .filter((item) => canAccessPath(item.href))
        .map((item) => ({
          ...item,
          label: getDynamicLabel(item.href, item.label),
        })),
    [canAccessPath, getDynamicLabel, recentItems]
  );

  // Node & section expansion handlers (respects optional single-module accordion mode)
  const handleToggleNode = useCallback(
    (key: string) => {
      setExpandedNodes((prev) => {
        const willOpen = !prev[key];
        const next = { ...prev };

        if (willOpen && displayPrefs.accordionMode && TOP_MODULE_KEYS.has(key)) {
          for (const k of Object.keys(next)) {
            if (k !== key && !k.startsWith(`${key}:`)) {
              next[k] = false;
            }
          }
        }

        next[key] = willOpen;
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
    },
    [displayPrefs.accordionMode]
  );

  const handleToggleSection = useCallback((section: NavItem["section"]) => {
    setCollapsedSections((prev) => {
      const next = { ...prev, [section]: !prev[section] };
      try {
        window.localStorage.setItem(SECTIONS_STORAGE_KEY, JSON.stringify(next));
      } catch {}
      return next;
    });
  }, []);

  const allExpanded = useMemo(
    () => ALL_TREE_NODE_KEYS.every((key) => !!expandedNodes[key]),
    [expandedNodes]
  );

  const anyExpanded = useMemo(
    () => ALL_TREE_NODE_KEYS.some((key) => !!expandedNodes[key]),
    [expandedNodes]
  );

  const handleExpandAll = useCallback(() => {
    const next: Record<string, boolean> = {};
    for (const key of ALL_TREE_NODE_KEYS) {
      next[key] = true;
    }
    setExpandedNodes(next);
    const openSections: Record<string, boolean> = {};
    for (const s of NAV_SECTIONS) openSections[s] = false;
    setCollapsedSections(openSections);
    try {
      window.localStorage.setItem(SECTIONS_STORAGE_KEY, JSON.stringify(openSections));
    } catch {}
  }, []);

  const handleCollapseAll = useCallback(() => {
    skipAutoExpandRef.current = true;
    setExpandedNodes({});
  }, []);

  // Desktop drag-to-resize handler with snap-to-collapse threshold
  const startResize = useCallback(
    (e: React.MouseEvent<HTMLDivElement>) => {
      if (collapsed) return;
      e.preventDefault();
      const startX = e.clientX;
      const startWidth = sidebarWidth;
      setIsResizing(true);
      setWillSnapCollapse(false);
      document.body.style.cursor = "col-resize";
      document.body.style.userSelect = "none";

      let latestWidth = startWidth;
      let snapCollapse = false;

      const onMouseMove = (ev: MouseEvent) => {
        const rawWidth = Math.round(startWidth + (ev.clientX - startX));
        snapCollapse = rawWidth < SNAP_COLLAPSE_THRESHOLD;
        setWillSnapCollapse(snapCollapse);
        if (!snapCollapse) {
          latestWidth = Math.min(MAX_SIDEBAR_WIDTH, Math.max(MIN_SIDEBAR_WIDTH, rawWidth));
          setSidebarWidth(latestWidth);
        }
      };

      const onMouseUp = () => {
        setIsResizing(false);
        setWillSnapCollapse(false);
        document.body.style.cursor = "";
        document.body.style.userSelect = "";
        window.removeEventListener("mousemove", onMouseMove);
        window.removeEventListener("mouseup", onMouseUp);

        if (snapCollapse) {
          onToggleCollapsed();
          return;
        }
        try {
          window.localStorage.setItem(WIDTH_STORAGE_KEY, String(latestWidth));
        } catch {}
      };

      window.addEventListener("mousemove", onMouseMove);
      window.addEventListener("mouseup", onMouseUp);
    },
    [collapsed, onToggleCollapsed, sidebarWidth]
  );

  const resetWidth = useCallback(() => {
    setSidebarWidth(DEFAULT_SIDEBAR_WIDTH);
    try {
      window.localStorage.setItem(WIDTH_STORAGE_KEY, String(DEFAULT_SIDEBAR_WIDTH));
    } catch {}
  }, []);

  return {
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
    allExpanded,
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
  };
}
