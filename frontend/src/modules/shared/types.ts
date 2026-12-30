import type { LucideIcon } from "lucide-react";

export type ErpModuleKey =
  | "material-management"
  | "procurement"
  | "sales"
  | "user-access-control";

export type ErpScreenCategory = "setup" | "transaction" | "reports";

export interface ErpScreenItem {
  slug: string;
  label: string;
  href: string;
  moduleKey: ErpModuleKey;
  group: string;
  subGroup?: string;
  category: ErpScreenCategory;
  code: string;
  description: string;
  columns: string[];
  actionLabel?: string;
}

export interface ErpSubGroup {
  key: "setup" | "transaction";
  label: "Setup" | "Transaction";
  description: string;
  items: ErpScreenItem[];
}

export interface ErpMenuGroup {
  key: string;
  label: string;
  description?: string;
  subGroups?: ErpSubGroup[];
  items?: ErpScreenItem[];
}

export interface ErpModuleDefinition {
  key: ErpModuleKey;
  href: string;
  label: string;
  shortLabel: string;
  code: string;
  tagline: string;
  description: string;
  badge: string;
  icon: LucideIcon;
  accentWrap: string;
  shortcut: string;
  chordKey: string;
  groups: ErpMenuGroup[];
}
