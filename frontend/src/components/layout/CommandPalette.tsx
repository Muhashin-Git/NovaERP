"use client";

import React, { useEffect, useMemo, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  ArrowRight,
  Copy,
  CornerDownLeft,
  Download,
  FileBarChart2,
  FileSpreadsheet,
  FolderCog,
  Keyboard,
  LogOut,
  Monitor,
  Moon,
  PanelLeft,
  RefreshCw,
  Search,
  Sparkles,
  Sun,
} from "lucide-react";
import {
  APPLE_BACKDROP_VARIANTS,
  APPLE_SPOTLIGHT_VARIANTS,
} from "@/config/motion";
import { ModalPortal } from "@/components/ui/ModalPortal";
import { ERP_MODULE_MAP } from "@/modules/shared/registry";
import { useAccess } from "@/providers/AccessProvider";
import { usePwa } from "@/providers/PwaProvider";
import type { ThemePreference, UiDensity } from "@/providers/ThemeProvider";

interface CommandAction {
  id: string;
  group: "Navigation" | "ERP Screens" | "Quick Actions" | "Appearance";
  label: string;
  desc: string;
  shortcut?: string;
  icon: React.ComponentType<{ className?: string }>;
  danger?: boolean;
  onSelect: () => void;
}

interface CommandPaletteProps {
  open: boolean;
  onClose: () => void;
  onNavigate: (href: string) => void;
  onToggleSidebar: () => void;
  onCopyEmail: () => void;
  onOpenShortcuts: () => void;
  onLogout: () => void;
  themePreference: ThemePreference;
  onSetTheme: (theme: ThemePreference) => void;
  density: UiDensity;
  onSetDensity: (density: UiDensity) => void;
  userEmail?: string;
}

export default function CommandPalette({
  open,
  onClose,
  onNavigate,
  onToggleSidebar,
  onCopyEmail,
  onOpenShortcuts,
  onLogout,
  themePreference,
  onSetTheme,
  density,
  onSetDensity,
  userEmail,
}: CommandPaletteProps) {
  const [query, setQuery] = useState("");
  const [activeIdx, setActiveIdx] = useState(0);
  const { allowedNavItems, allowedScreens } = useAccess();
  const { canInstall, updateAvailable, promptInstall, applyUpdate } = usePwa();

  useEffect(() => {
    if (open) {
      setQuery("");
      setActiveIdx(0);
    }
  }, [open]);

  const actions = useMemo<CommandAction[]>(() => {
    const navActions: CommandAction[] = allowedNavItems.map((item) => ({
      id: `nav-${item.href}`,
      group: "Navigation",
      label: item.label,
      desc: item.desc,
      shortcut: item.shortcut,
      icon: item.icon,
      onSelect: () => {
        onClose();
        onNavigate(item.href);
      },
    }));

    const quickActions: CommandAction[] = [
      {
        id: "action-sidebar",
        group: "Quick Actions",
        label: "Toggle Sidebar Rail",
        desc: "Expand or collapse the navigation sidebar",
        shortcut: "Ctrl B",
        icon: PanelLeft,
        onSelect: () => {
          onToggleSidebar();
          onClose();
        },
      },
      ...(userEmail
        ? [
            {
              id: "action-copy-email",
              group: "Quick Actions" as const,
              label: "Copy Account Email",
              desc: userEmail,
              icon: Copy,
              onSelect: () => {
                onCopyEmail();
                onClose();
              },
            },
          ]
        : []),
      {
        id: "action-shortcuts",
        group: "Quick Actions",
        label: "View Keyboard Shortcuts",
        desc: "See all workspace hotkeys and navigation combos",
        shortcut: "?",
        icon: Keyboard,
        onSelect: () => {
          onClose();
          onOpenShortcuts();
        },
      },
      ...(canInstall
        ? [
            {
              id: "action-install-pwa",
              group: "Quick Actions" as const,
              label: "Install NovaERP App (PWA)",
              desc: "Install for standalone window & offline-first POS access",
              icon: Download,
              onSelect: () => {
                onClose();
                void promptInstall();
              },
            },
          ]
        : []),
      ...(updateAvailable
        ? [
            {
              id: "action-update-pwa",
              group: "Quick Actions" as const,
              label: "Reload for NovaERP Update",
              desc: "Activate the latest downloaded PWA release",
              icon: RefreshCw,
              onSelect: () => {
                onClose();
                applyUpdate();
              },
            },
          ]
        : []),
      {
        id: "action-logout",
        group: "Quick Actions",
        label: "Sign Out of Workspace",
        desc: "Revoke current JWT session and return to login",
        icon: LogOut,
        danger: true,
        onSelect: () => {
          onClose();
          onLogout();
        },
      },
    ];

    const appearanceActions: CommandAction[] = [
      {
        id: "theme-light",
        group: "Appearance",
        label: "Theme: Porcelain Light",
        desc: themePreference === "light" ? "Currently active" : "Switch to daylight workspace",
        icon: Sun,
        onSelect: () => {
          onSetTheme("light");
          onClose();
        },
      },
      {
        id: "theme-dark",
        group: "Appearance",
        label: "Theme: Obsidian Emerald Dark",
        desc: themePreference === "dark" ? "Currently active" : "Switch to dark workspace",
        icon: Moon,
        onSelect: () => {
          onSetTheme("dark");
          onClose();
        },
      },
      {
        id: "theme-system",
        group: "Appearance",
        label: "Theme: Match System",
        desc: themePreference === "system" ? "Currently active" : "Follow OS preference",
        icon: Monitor,
        onSelect: () => {
          onSetTheme("system");
          onClose();
        },
      },
      {
        id: "density-toggle",
        group: "Appearance",
        label: `Density: Switch to ${density === "comfortable" ? "Compact" : "Comfortable"}`,
        desc: `Currently using ${density} layout spacing`,
        icon: Sparkles,
        onSelect: () => {
          onSetDensity(density === "comfortable" ? "compact" : "comfortable");
          onClose();
        },
      },
    ];

    const erpScreenActions: CommandAction[] = allowedScreens.map((screen) => {
      const mod = ERP_MODULE_MAP[screen.moduleKey];
      const ScreenIcon =
        screen.category === "setup"
          ? FolderCog
          : screen.category === "transaction"
          ? FileSpreadsheet
          : FileBarChart2;
      const trail = screen.subGroup
        ? `${mod.label} › ${screen.group} › ${screen.subGroup}`
        : `${mod.label} › ${screen.group}`;
      return {
        id: `erp-${screen.href}`,
        group: "ERP Screens",
        label: screen.label,
        desc: `${trail} · ${screen.code}`,
        icon: ScreenIcon,
        onSelect: () => {
          onClose();
          onNavigate(screen.href);
        },
      };
    });

    return [...navActions, ...erpScreenActions, ...quickActions, ...appearanceActions];
  }, [
    allowedNavItems,
    allowedScreens,
    applyUpdate,
    canInstall,
    density,
    onClose,
    onCopyEmail,
    onLogout,
    onNavigate,
    onOpenShortcuts,
    onSetDensity,
    onSetTheme,
    onToggleSidebar,
    promptInstall,
    themePreference,
    updateAvailable,
    userEmail,
  ]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return actions.filter((a) => a.group !== "ERP Screens");
    return actions.filter(
      (a) =>
        a.label.toLowerCase().includes(q) ||
        a.desc.toLowerCase().includes(q) ||
        a.group.toLowerCase().includes(q)
    );
  }, [actions, query]);

  const grouped = useMemo(() => {
    const groups: Array<{
      name: CommandAction["group"];
      items: Array<{ action: CommandAction; flatIdx: number }>;
    }> = [];
    const order: Array<CommandAction["group"]> = [
      "Navigation",
      "ERP Screens",
      "Quick Actions",
      "Appearance",
    ];
    let cursor = 0;
    for (const groupName of order) {
      const matched = filtered.filter((item) => item.group === groupName);
      if (matched.length > 0) {
        groups.push({
          name: groupName,
          items: matched.map((action) => ({ action, flatIdx: cursor++ })),
        });
      }
    }
    return groups;
  }, [filtered]);

  return (
    <ModalPortal>
      <AnimatePresence>
        {open && (
          <motion.div
            variants={APPLE_BACKDROP_VARIANTS}
            initial="hidden"
            animate="visible"
            exit="exit"
            onClick={onClose}
            className="fixed inset-0 z-[70] bg-slate-950/45 dark:bg-[#010906]/70 backdrop-blur-md flex items-start justify-center pt-[10vh] px-4"
          >
          <motion.div
            variants={APPLE_SPOTLIGHT_VARIANTS}
            initial="hidden"
            animate="visible"
            exit="exit"
            role="dialog"
            aria-modal="true"
            onClick={(e) => e.stopPropagation()}
            className="relative w-full max-w-[580px] rounded-[22px] glass-elevated overflow-hidden will-change-transform shadow-[0_32px_90px_-20px_rgba(15,23,42,0.32),0_0_0_1px_rgba(255,255,255,0.65)_inset] dark:shadow-[0_36px_100px_-20px_rgba(0,0,0,0.92),0_0_0_1px_rgba(110,231,183,0.1)_inset]"
          >
            <div className="top-sheen" />

            <div className="flex items-center gap-3 px-4 py-3.5 border-b border-slate-200/75 dark:border-emerald-300/[0.10]">
              <Search className="h-4 w-4 text-indigo-500 dark:text-emerald-300 shrink-0" />
              <input
                autoFocus
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value);
                  setActiveIdx(0);
                }}
                onKeyDown={(e) => {
                  if (e.key === "ArrowDown") {
                    e.preventDefault();
                    setActiveIdx((i) => Math.min(i + 1, Math.max(0, filtered.length - 1)));
                  } else if (e.key === "ArrowUp") {
                    e.preventDefault();
                    setActiveIdx((i) => Math.max(i - 1, 0));
                  } else if (e.key === "Enter" && filtered[activeIdx]) {
                    e.preventDefault();
                    filtered[activeIdx].onSelect();
                  }
                }}
                placeholder="Search modules, actions, themes, or commands..."
                className="flex-1 bg-transparent text-[13.5px] text-slate-900 dark:text-emerald-50 placeholder:text-slate-400 dark:placeholder:text-emerald-200/45 focus:outline-none"
              />
              <kbd className="kbd-chip">ESC</kbd>
            </div>

            <div className="max-h-[380px] overflow-y-auto p-2 space-y-2.5">
              {filtered.length === 0 ? (
                <div className="py-10 text-center text-xs text-slate-500 dark:text-emerald-100/65">
                  No commands matching &ldquo;{query}&rdquo;
                </div>
              ) : (
                grouped.map((group) => (
                  <div key={group.name}>
                    <div className="px-3 pb-1 pt-0.5 text-[10px] font-semibold uppercase tracking-[0.09em] text-slate-400 dark:text-emerald-200/45">
                      {group.name}
                    </div>
                    <div className="space-y-0.5">
                      {group.items.map(({ action, flatIdx }) => {
                        const Icon = action.icon;
                        const highlighted = flatIdx === activeIdx;
                        return (
                          <button
                            key={action.id}
                            type="button"
                            onMouseEnter={() => setActiveIdx(flatIdx)}
                            onClick={action.onSelect}
                            className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-left transition-colors ${
                              highlighted
                                ? action.danger
                                  ? "bg-rose-50 dark:bg-rose-500/15"
                                  : "bg-indigo-50/90 dark:bg-emerald-500/15"
                                : "hover:bg-slate-50 dark:hover:bg-emerald-300/[0.05]"
                            }`}
                          >
                            <span
                              className={`h-8 w-8 rounded-lg border flex items-center justify-center shrink-0 transition-colors ${
                                highlighted
                                  ? action.danger
                                    ? "bg-rose-100/80 dark:bg-rose-500/20 border-rose-200 dark:border-rose-400/35 text-rose-600 dark:text-rose-300"
                                    : "bg-white dark:bg-emerald-500/20 border-indigo-200/80 dark:border-emerald-400/35 text-indigo-600 dark:text-emerald-300 shadow-xs"
                                  : "bg-slate-50/90 dark:bg-emerald-300/[0.05] border-slate-200/75 dark:border-emerald-300/[0.10] text-slate-500 dark:text-emerald-200/65"
                              }`}
                            >
                              <Icon className="h-4 w-4" />
                            </span>
                            <span className="flex-1 min-w-0">
                              <span
                                className={`block text-[13px] font-medium truncate ${
                                  action.danger && highlighted
                                    ? "text-rose-700 dark:text-rose-200"
                                    : "text-slate-900 dark:text-emerald-50"
                                }`}
                              >
                                {action.label}
                              </span>
                              <span className="block text-[11px] text-slate-400 dark:text-emerald-200/55 truncate">
                                {action.desc}
                              </span>
                            </span>
                            {action.shortcut && !highlighted && (
                              <kbd className="kbd-chip shrink-0">{action.shortcut}</kbd>
                            )}
                            {highlighted && (
                              <CornerDownLeft className="h-3.5 w-3.5 text-indigo-600 dark:text-emerald-300 shrink-0" />
                            )}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ))
              )}
            </div>

            <div className="px-4 py-2.5 border-t border-slate-200/70 dark:border-emerald-300/[0.10] bg-slate-50/70 dark:bg-emerald-300/[0.025] flex items-center justify-between gap-3 text-[11px] text-slate-500 dark:text-emerald-200/55">
              <div className="flex items-center gap-3.5">
                <span className="inline-flex items-center gap-1">
                  <kbd className="kbd-chip">↑↓</kbd> Navigate
                </span>
                <span className="inline-flex items-center gap-1">
                  <kbd className="kbd-chip">↵</kbd> Run
                </span>
                <span className="hidden sm:inline-flex items-center gap-1">
                  <kbd className="kbd-chip">Ctrl+B</kbd> Sidebar
                </span>
              </div>
              <span className="inline-flex items-center gap-1 font-medium text-indigo-600 dark:text-emerald-300">
                Commerce OS <ArrowRight className="h-3 w-3" />
              </span>
            </div>
          </motion.div>
        </motion.div>
        )}
      </AnimatePresence>
    </ModalPortal>
  );
}
