import type { LucideIcon } from "lucide-react";
import type { NavItem } from "@/config/navigation";
import type {
  ErpMenuGroup,
  ErpModuleDefinition,
  ErpModuleKey,
} from "@/modules/shared/types";
import type { UserProfile, WorkspaceStats } from "@/types";

export interface SidebarProps {
  pathname: string;
  collapsed: boolean;
  mobileOpen: boolean;
  user: UserProfile | null;
  stats: WorkspaceStats;
  onToggleCollapsed: () => void;
  onCloseMobile: () => void;
  onOpenShortcuts: () => void;
  onOpenCommandPalette?: () => void;
  onLogout: () => void;
}

export interface PinnedNavEntry {
  href: string;
  label: string;
  code?: string;
  moduleLabel?: string;
  pinnedAt: number;
}

export interface RecentNavEntry {
  href: string;
  label: string;
  code?: string;
  moduleLabel?: string;
  visitedAt: number;
}

export type SidebarViewTab = "menu" | "pinned" | "recent";

export type SidebarSearchCategory = "all" | "forms" | "reports" | "modules";

export interface SidebarSearchMatch {
  id: string;
  href: string;
  label: string;
  breadcrumb: string;
  code?: string;
  description: string;
  icon: LucideIcon;
  moduleKey?: NavItem["moduleKey"];
  isScreen: boolean;
  category: "forms" | "reports" | "modules";
}

export interface FlyoutAnchorState {
  rect: DOMRect;
  kind: "module" | "tooltip" | "pinned" | "recent";
  item?: NavItem;
  label?: string;
  description?: string;
  shortcut?: string;
  badgeCount?: number;
  moduleDef?: ErpModuleDefinition;
  groups?: ErpMenuGroup[];
}

export interface ResolvedNavItem {
  item: NavItem;
  displayLabel: string;
  moduleDef?: ErpModuleDefinition;
  permittedGroups?: ErpMenuGroup[];
  totalScreens: number;
}

export interface SidebarDisplayPrefs {
  showTCodes: boolean;
  accordionMode: boolean;
}

export type FocusedModuleKey = ErpModuleKey | null;
