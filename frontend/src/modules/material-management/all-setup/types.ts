import type React from "react";

export type AllSetupTabKey =
  | "item-info"
  | "uom-setup"
  | "group-setup"
  | "item-type-setup"
  | "return-type-setup";

export type ReturnCategory = "Both" | "External" | "Internal";
export type StatusFilter = "ALL" | "ACTIVE" | "INACTIVE";

export interface UomRecord {
  uom_no: number;
  uom_code: string;
  uom_name: string;
  short_name: string | null;
  precision_scale: number;
  description: string | null;
  is_active: number;
}

export interface ItemGroupRecord {
  group_no: number;
  group_code: string;
  group_name: string;
  parent_group_no: number | null;
  parent_group_name: string | null;
  description: string | null;
  is_active: number;
}

export interface ItemTypeRecord {
  item_type_no: number;
  type_code: string;
  type_name: string;
  is_stockable: number;
  description: string | null;
  is_active: number;
}

export interface ReturnTypeRecord {
  return_type_no: number;
  return_code: string;
  return_name: string;
  return_category: ReturnCategory;
  affects_stock: number;
  description: string | null;
  is_active: number;
}

export interface ItemInfoRecord {
  item_no: number;
  item_code: string;
  item_name: string;
  short_name: string | null;
  uom_no: number | null;
  uom_code: string | null;
  uom_name: string | null;
  group_no: number | null;
  group_code: string | null;
  group_name: string | null;
  item_type_no: number | null;
  type_code: string | null;
  type_name: string | null;
  brand_name: string | null;
  manufacturer: string | null;
  purchase_price: number;
  sales_price: number;
  reorder_level: number;
  is_expirable: number;
  is_batch_tracked: number;
  description: string | null;
  is_active: number;
}

export interface AllSetupData {
  items: ItemInfoRecord[];
  uoms: UomRecord[];
  groups: ItemGroupRecord[];
  item_types: ItemTypeRecord[];
  return_types: ReturnTypeRecord[];
}

export interface ItemFormState {
  item_code: string;
  item_name: string;
  short_name: string;
  uom_no: string;
  group_no: string;
  item_type_no: string;
  brand_name: string;
  manufacturer: string;
  purchase_price: string;
  sales_price: string;
  reorder_level: string;
  is_expirable: number;
  is_batch_tracked: number;
  description: string;
  is_active: number;
}

export interface UomFormState {
  uom_code: string;
  uom_name: string;
  short_name: string;
  precision_scale: string;
  description: string;
  is_active: number;
}

export interface GroupFormState {
  group_code: string;
  group_name: string;
  parent_group_no: string;
  description: string;
  is_active: number;
}

export interface ItemTypeFormState {
  type_code: string;
  type_name: string;
  is_stockable: number;
  description: string;
  is_active: number;
}

export interface ReturnTypeFormState {
  return_code: string;
  return_name: string;
  return_category: ReturnCategory;
  affects_stock: number;
  description: string;
  is_active: number;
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
