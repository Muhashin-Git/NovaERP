import type React from "react";

export type AllSetupTabKey =
  | "item-info"
  | "uom-setup"
  | "group-setup"
  | "item-type-setup"
  | "return-type-setup";

export type StatusFilter = "ALL" | "ACTIVE" | "INACTIVE";
export type ItemIdentifyType = "U" | "G";
export type YesNoFlag = "Y" | "N";

export interface UomRecord {
  uom_no: number;
  uom_code: string;
  uom_name: string;
  description: string | null;
  is_fraction: YesNoFlag;
  is_active: number;
  created_by?: number | null;
  created_at?: string | null;
  updated_by?: number | null;
  update_at?: string | null;
  company_no?: number;
}

export interface ItemGroupRecord {
  group_no: number;
  group_name: string;
  description: string | null;
  is_active: number;
  created_by?: number | null;
  created_at?: string | null;
  updated_by?: number | null;
  update_at?: string | null;
  company_no?: number;
}

export interface ItemTypeRecord {
  type_no: number;
  type_name: string;
  description: string | null;
  is_active: number;
  created_by?: number | null;
  created_at?: string | null;
  updated_by?: number | null;
  update_at?: string | null;
  company_no?: number;
}

export interface ReturnTypeRecord {
  rettype_no: number;
  rettype_name: string;
  description: string | null;
  is_active: number;
  created_by?: number | null;
  created_at?: string | null;
  updated_by?: number | null;
  update_at?: string | null;
  company_no?: number;
}

export interface ItemInfoRecord {
  item_no: number;
  ud_item_no: string;
  item_name: string | null;
  description: string | null;
  parent_item_no: number | null;
  parent_ud_item_no?: string | null;
  parent_item_name?: string | null;
  reorder_level: number | null;
  is_expireable: number;
  is_batch_required: number;
  identify_type: ItemIdentifyType;
  uom_no: number | null;
  uom_code?: string | null;
  uom_name?: string | null;
  method_no: number | null;
  generic_no: number | null;
  product_type_no: number | null;
  is_replaceable: number;
  group_no: number | null;
  group_code?: string | null;
  group_name?: string | null;
  manufacturer_no: number | null;
  is_item: number;
  item_type_no: number | null;
  type_code?: string | null;
  type_name?: string | null;
  price: number | null;
  mrp: number | null;
  is_active: number;
  created_by?: number | null;
  created_at?: string | null;
  updated_by?: number | null;
  update_at?: string | null;
  company_no?: number;
}

export interface AllSetupData {
  items: ItemInfoRecord[];
  uoms: UomRecord[];
  groups: ItemGroupRecord[];
  item_types: ItemTypeRecord[];
  return_types: ReturnTypeRecord[];
}

export interface ItemFormState {
  item_no: number | null;
  ud_item_no: string;
  item_name: string;
  description: string;
  parent_item_no: string;
  reorder_level: string;
  is_expireable: number;
  is_batch_required: number;
  identify_type: ItemIdentifyType;
  uom_no: string;
  method_no: string;
  generic_no: string;
  product_type_no: string;
  is_replaceable: number;
  group_no: string;
  manufacturer_no: string;
  is_item: number;
  item_type_no: string;
  price: string;
  mrp: string;
  is_active: number;
  created_at: string;
}

export interface UomFormState {
  uom_no: number | null;
  uom_code: string;
  uom_name: string;
  description: string;
  is_fraction: YesNoFlag;
  is_active: number;
  created_at: string;
}

export interface GroupFormState {
  group_no: number | null;
  group_name: string;
  description: string;
  is_active: number;
  created_at: string;
}

export interface ItemTypeFormState {
  type_no: number | null;
  type_name: string;
  description: string;
  is_active: number;
  created_at: string;
}

export interface ReturnTypeFormState {
  rettype_no: number | null;
  rettype_name: string;
  description: string;
  is_active: number;
  created_at: string;
}

export interface AllSetupForms {
  item: ItemFormState;
  uom: UomFormState;
  group: GroupFormState;
  itemType: ItemTypeFormState;
  returnType: ReturnTypeFormState;
}

export type EditingRecord =
  | { tab: "item-info"; record: ItemInfoRecord }
  | { tab: "uom-setup"; record: UomRecord }
  | { tab: "group-setup"; record: ItemGroupRecord }
  | { tab: "item-type-setup"; record: ItemTypeRecord }
  | { tab: "return-type-setup"; record: ReturnTypeRecord };

export interface DeleteTarget {
  tab: AllSetupTabKey;
  id: number;
  label: string;
}

export interface TabDefinition {
  key: AllSetupTabKey;
  label: string;
  singular: string;
  description: string;
  icon: React.ComponentType<{ className?: string }>;
}
