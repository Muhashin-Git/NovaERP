import { FolderTree, Package, RotateCcw, Ruler, Tags } from "lucide-react";
import type {
  AllSetupData,
  GroupFormState,
  ItemFormState,
  ItemTypeFormState,
  ReturnTypeFormState,
  TabDefinition,
  UomFormState,
} from "./types";

export const ALL_SETUP_TABS: TabDefinition[] = [
  {
    key: "item-info",
    label: "Item Info",
    singular: "Item",
    description:
      "Maintain master inventory items, linked UoM, group, item type, pricing, and batch/expiry controls.",
    icon: Package,
  },
  {
    key: "uom-setup",
    label: "UoM Setup",
    singular: "UoM",
    description:
      "Configure standard units of measure, abbreviations, and decimal precision for stock quantities.",
    icon: Ruler,
  },
  {
    key: "group-setup",
    label: "Group Setup",
    singular: "Item Group",
    description:
      "Organize material items into structured parent groups and sub-categories for reporting and control.",
    icon: FolderTree,
  },
  {
    key: "item-type-setup",
    label: "Item Type Setup",
    singular: "Item Type",
    description:
      "Classify items into stockable or non-stockable material types such as raw materials, consumables, and assets.",
    icon: Tags,
  },
  {
    key: "return-type-setup",
    label: "Return Type Setup",
    singular: "Return Type",
    description:
      "Define external supplier and internal store return reasons along with stock balance impact rules.",
    icon: RotateCcw,
  },
];

export const EMPTY_SETUP_DATA: AllSetupData = {
  items: [],
  uoms: [],
  groups: [],
  item_types: [],
  return_types: [],
};

export const INITIAL_ITEM_FORM: ItemFormState = {
  item_code: "",
  item_name: "",
  short_name: "",
  uom_no: "",
  group_no: "",
  item_type_no: "",
  brand_name: "",
  manufacturer: "",
  purchase_price: "0",
  sales_price: "0",
  reorder_level: "0",
  is_expirable: 0,
  is_batch_tracked: 0,
  description: "",
  is_active: 1,
};

export const INITIAL_UOM_FORM: UomFormState = {
  uom_code: "",
  uom_name: "",
  short_name: "",
  precision_scale: "2",
  description: "",
  is_active: 1,
};

export const INITIAL_GROUP_FORM: GroupFormState = {
  group_code: "",
  group_name: "",
  parent_group_no: "",
  description: "",
  is_active: 1,
};

export const INITIAL_ITEM_TYPE_FORM: ItemTypeFormState = {
  type_code: "",
  type_name: "",
  is_stockable: 1,
  description: "",
  is_active: 1,
};

export const INITIAL_RETURN_TYPE_FORM: ReturnTypeFormState = {
  return_code: "",
  return_name: "",
  return_category: "Both",
  affects_stock: 1,
  description: "",
  is_active: 1,
};

export const INPUT_CLASS =
  "w-full rounded-xl border border-slate-200/90 dark:border-emerald-300/[0.14] bg-slate-50/80 dark:bg-emerald-300/[0.04] px-3 py-2 text-xs text-slate-900 dark:text-emerald-50 placeholder:text-slate-400 dark:placeholder:text-emerald-200/40 focus:bg-white dark:focus:bg-[#0c241e] focus:border-indigo-400 dark:focus:border-emerald-400/50 focus:outline-none transition";

export const LABEL_CLASS =
  "block text-[11px] font-semibold text-slate-700 dark:text-emerald-100/80 mb-1.5";

export const CHECKBOX_CLASS =
  "rounded border-slate-300 text-indigo-600 focus:ring-indigo-500";

export const CHECKBOX_LABEL_CLASS =
  "inline-flex items-center gap-2 text-xs font-medium text-slate-700 dark:text-emerald-100 cursor-pointer";

export const TABLE_HEAD_CLASS =
  "bg-slate-50/85 dark:bg-emerald-300/[0.035] border-b border-slate-200/65 dark:border-emerald-300/[0.08] text-[10.5px] font-semibold uppercase tracking-wider text-slate-500 dark:text-emerald-200/60";

export const TABLE_BODY_CLASS =
  "divide-y divide-slate-200/60 dark:divide-emerald-300/[0.07]";

export const TABLE_ROW_CLASS =
  "hover:bg-slate-50/75 dark:hover:bg-emerald-300/[0.03] transition-colors";
