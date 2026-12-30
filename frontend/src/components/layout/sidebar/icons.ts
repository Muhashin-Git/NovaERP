import {
  FileBarChart2,
  FileCheck2,
  FileSpreadsheet,
  FolderCog,
  FolderOpen,
  Lock,
  ShieldCheck,
  Users,
  type LucideIcon,
} from "lucide-react";

/** Semantic icon mapping for ERP module menu groups & UAC security pillars */
export function getGroupIcon(groupKey: string): LucideIcon {
  switch (groupKey) {
    case "forms":
      return FolderOpen;
    case "reports":
      return FileBarChart2;
    case "identity-access":
      return Users;
    case "roles-permissions":
      return ShieldCheck;
    case "auth-sessions":
      return Lock;
    case "governance-audit":
      return FileCheck2;
    default:
      return FileBarChart2;
  }
}

export function getSubGroupIcon(subKey: string): LucideIcon {
  return subKey === "setup" ? FolderCog : FileSpreadsheet;
}
