import { FolderTree, Package, RotateCcw, Ruler, Tags } from "lucide-react";
import type { SelectOption } from "./components/SetupFormControls";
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
      "Maintain master inventory items in MM_ITEMINFO including hierarchy, classification, pricing, MRP, identification type, and control switches.",
    icon: Package,
  },
  {
    key: "uom-setup",
    label: "UoM Setup",
    singular: "UoM",
    description:
      "Configure standard units of measure in MM_UOMINFO including code, name, description, fractional quantity support, and active status.",
    icon: Ruler,
  },
  {
    key: "group-setup",
    label: "Item Group",
    singular: "Item Group",
    description:
      "Organize material items into structured item groups in MM_ITEMGROUP for inventory classification and reporting.",
    icon: FolderTree,
  },
  {
    key: "item-type-setup",
    label: "Item Type",
    singular: "Item Type",
    description:
      "Classify material items into structured item types in MM_ITEMTYPE such as raw materials, consumables, and assets.",
    icon: Tags,
  },
  {
    key: "return-type-setup",
    label: "Return Type",
    singular: "Return Type",
    description:
      "Define external supplier and internal store return types in MM_RETURNTYPE for inventory return workflows.",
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

export function formatCurrentDateTime(dateInput?: string | Date | null): string {
  const date = dateInput ? new Date(dateInput) : new Date();
  if (Number.isNaN(date.getTime())) return "";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(
    date.getHours()
  )}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`;
}

export function createInitialItemForm(): ItemFormState {
  return {
    item_no: null,
    ud_item_no: "",
    item_name: "",
    description: "",
    parent_item_no: "",
    reorder_level: "",
    is_expireable: 1,
    is_batch_required: 1,
    identify_type: "G",
    uom_no: "",
    method_no: "",
    generic_no: "",
    product_type_no: "",
    is_replaceable: 1,
    group_no: "",
    manufacturer_no: "",
    is_item: 1,
    item_type_no: "",
    price: "",
    mrp: "",
    is_active: 1,
    created_at: formatCurrentDateTime(),
  };
}

export const INITIAL_ITEM_FORM: ItemFormState = createInitialItemForm();

export function createInitialUomForm(): UomFormState {
  return {
    uom_no: null,
    uom_code: "",
    uom_name: "",
    description: "",
    is_fraction: "N",
    is_active: 1,
    created_at: formatCurrentDateTime(),
  };
}

export const INITIAL_UOM_FORM: UomFormState = createInitialUomForm();

export function createInitialGroupForm(): GroupFormState {
  return {
    group_no: null,
    group_name: "",
    description: "",
    is_active: 1,
    created_at: formatCurrentDateTime(),
  };
}

export const INITIAL_GROUP_FORM: GroupFormState = createInitialGroupForm();

export function createInitialItemTypeForm(): ItemTypeFormState {
  return {
    type_no: null,
    type_name: "",
    description: "",
    is_active: 1,
    created_at: formatCurrentDateTime(),
  };
}

export const INITIAL_ITEM_TYPE_FORM: ItemTypeFormState = createInitialItemTypeForm();

export function createInitialReturnTypeForm(): ReturnTypeFormState {
  return {
    rettype_no: null,
    rettype_name: "",
    description: "",
    is_active: 1,
    created_at: formatCurrentDateTime(),
  };
}

export const INITIAL_RETURN_TYPE_FORM: ReturnTypeFormState =
  createInitialReturnTypeForm();

export const ITEM_METHOD_OPTIONS: SelectOption[] = [
  { value: "1", code: "FIFO", label: "First In, First Out (FIFO)" },
  { value: "2", code: "FEFO", label: "First Expired, First Out (FEFO)" },
  { value: "3", code: "WAVG", label: "Weighted Average Cost" },
  { value: "4", code: "LIFO", label: "Last In, First Out (LIFO)" },
  { value: "5", code: "STD", label: "Standard Costing" },
];

export const ITEM_GENERIC_OPTIONS: SelectOption[] = [
  { value: "1", code: "GEN-001", label: "General Consumable" },
  { value: "2", code: "GEN-002", label: "Medical / Surgical Supply" },
  { value: "3", code: "GEN-003", label: "Laboratory Reagent" },
  { value: "4", code: "GEN-004", label: "Office & Stationery" },
  { value: "5", code: "GEN-005", label: "IT Hardware & Accessories" },
  { value: "6", code: "GEN-006", label: "Engineering Spare Part" },
];

export const ITEM_PRODUCT_TYPE_OPTIONS: SelectOption[] = [
  { value: "1", code: "PT-RAW", label: "Raw Material" },
  { value: "2", code: "PT-FIN", label: "Finished Goods" },
  { value: "3", code: "PT-CON", label: "Consumable" },
  { value: "4", code: "PT-AST", label: "Fixed Asset / Equipment" },
  { value: "5", code: "PT-PKG", label: "Packaging Material" },
  { value: "6", code: "PT-SPR", label: "Spare Part" },
];

export const ITEM_MANUFACTURER_OPTIONS: SelectOption[] = [
  { value: "1", code: "MFR-001", label: "NovaMed Industries" },
  { value: "2", code: "MFR-002", label: "Apex Healthcare Supply" },
  { value: "3", code: "MFR-003", label: "Global Industrial Corp" },
  { value: "4", code: "MFR-004", label: "MedTech Precision Ltd" },
  { value: "5", code: "MFR-005", label: "Prime Logistics & Packaging" },
];

export function resolveLookupLabel(
  options: SelectOption[],
  id: number | null | undefined
): string | null {
  if (id === null || id === undefined) return null;
  const matched = options.find((opt) => opt.value === String(id));
  return matched ? matched.label : `#${id}`;
}

export const INPUT_CLASS =
  "w-full rounded-xl border border-slate-200/90 dark:border-emerald-300/[0.14] bg-slate-50/80 dark:bg-emerald-300/[0.04] px-3 py-2 text-xs text-slate-900 dark:text-emerald-50 placeholder:text-slate-400 dark:placeholder:text-emerald-200/40 focus:bg-white dark:focus:bg-[#0c241e] focus:border-indigo-400 dark:focus:border-emerald-400/50 focus:outline-none transition";

export const READONLY_INPUT_CLASS =
  "w-full rounded-xl border border-slate-200/80 dark:border-emerald-300/[0.1] bg-slate-100/90 dark:bg-emerald-300/[0.03] px-3 py-2 text-xs text-slate-600 dark:text-emerald-200/75 cursor-not-allowed";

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
