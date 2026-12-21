import { exportCsvFile } from "@/lib/format";
import {
  ITEM_GENERIC_OPTIONS,
  ITEM_MANUFACTURER_OPTIONS,
  ITEM_METHOD_OPTIONS,
  ITEM_PRODUCT_TYPE_OPTIONS,
  resolveLookupLabel,
} from "../constants";
import type { AllSetupData, AllSetupTabKey, ItemInfoRecord } from "../types";

export function exportItemInfoCsv(items: ItemInfoRecord[], suffix = "all"): void {
  const dateStamp = new Date().toISOString().slice(0, 10);
  exportCsvFile(
    `novaerp-mm-iteminfo-${suffix}-${dateStamp}.csv`,
    [
      "Item No",
      "UD Item No",
      "Item Name",
      "Description",
      "Parent Item",
      "Reorder Level",
      "Expirable",
      "Batch Required",
      "Identify Type",
      "UoM",
      "Method",
      "Generic",
      "Product Type",
      "Replaceable",
      "Group",
      "Manufacturer",
      "Is Item",
      "Item Type",
      "Price",
      "MRP",
      "Status",
      "Created At",
    ],
    items.map((r) => [
      r.item_no,
      r.ud_item_no,
      r.item_name || "",
      r.description || "",
      r.parent_item_name || (r.parent_item_no ? `#${r.parent_item_no}` : ""),
      r.reorder_level ?? "",
      r.is_expireable === 1 ? "Yes" : "No",
      r.is_batch_required === 1 ? "Yes" : "No",
      r.identify_type === "U" ? "Unique (U)" : "Group (G)",
      r.uom_code ? `${r.uom_code} - ${r.uom_name}` : r.uom_no ?? "",
      resolveLookupLabel(ITEM_METHOD_OPTIONS, r.method_no) || "",
      resolveLookupLabel(ITEM_GENERIC_OPTIONS, r.generic_no) || "",
      resolveLookupLabel(ITEM_PRODUCT_TYPE_OPTIONS, r.product_type_no) || "",
      r.is_replaceable === 1 ? "Yes" : "No",
      r.group_name || (r.group_no ? `#${r.group_no}` : ""),
      resolveLookupLabel(ITEM_MANUFACTURER_OPTIONS, r.manufacturer_no) || "",
      r.is_item === 1 ? "Yes" : "No",
      r.type_name || (r.item_type_no ? `#${r.item_type_no}` : ""),
      r.price ?? "",
      r.mrp ?? "",
      r.is_active === 1 ? "Active" : "Inactive",
      r.created_at || "",
    ])
  );
}

export function exportAllSetupTabCsv(
  activeTab: AllSetupTabKey,
  filtered: AllSetupData
): void {
  const dateStamp = new Date().toISOString().slice(0, 10);

  switch (activeTab) {
    case "item-info":
      exportItemInfoCsv(filtered.items, "all");
      return;

    case "uom-setup":
      exportCsvFile(
        `novaerp-mm-uominfo-${dateStamp}.csv`,
        ["UoM No", "UoM Code", "UoM Name", "Is Fraction", "Description", "Status", "Created At"],
        filtered.uoms.map((r) => [
          r.uom_no,
          r.uom_code,
          r.uom_name,
          r.is_fraction === "Y" ? "Yes (Y)" : "No (N)",
          r.description || "",
          r.is_active === 1 ? "Active" : "Inactive",
          r.created_at || "",
        ])
      );
      return;

    case "group-setup":
      exportCsvFile(
        `novaerp-mm-itemgroup-${dateStamp}.csv`,
        ["Group No", "Group Name", "Description", "Status", "Created At"],
        filtered.groups.map((r) => [
          r.group_no,
          r.group_name,
          r.description || "",
          r.is_active === 1 ? "Active" : "Inactive",
          r.created_at || "",
        ])
      );
      return;

    case "item-type-setup":
      exportCsvFile(
        `novaerp-mm-itemtype-${dateStamp}.csv`,
        ["Type No", "Type Name", "Description", "Status", "Created At"],
        filtered.item_types.map((r) => [
          r.type_no,
          r.type_name,
          r.description || "",
          r.is_active === 1 ? "Active" : "Inactive",
          r.created_at || "",
        ])
      );
      return;

    case "return-type-setup":
      exportCsvFile(
        `novaerp-mm-returntype-${dateStamp}.csv`,
        ["Return Type No", "Return Type Name", "Description", "Status", "Created At"],
        filtered.return_types.map((r) => [
          r.rettype_no,
          r.rettype_name,
          r.description || "",
          r.is_active === 1 ? "Active" : "Inactive",
          r.created_at || "",
        ])
      );
  }
}
