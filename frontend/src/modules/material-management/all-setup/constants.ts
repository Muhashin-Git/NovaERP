import { FolderTree, Package, RotateCcw, Ruler, Tags } from "lucide-react";
import { formatCurrentDateTime } from "@/lib/format";
import type { SelectOption } from "@/modules/shared/setup";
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
