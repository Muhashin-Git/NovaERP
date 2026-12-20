import { exportCsvFile } from "@/lib/format";
import type { AllSetupData, AllSetupTabKey } from "../types";

export function exportAllSetupTabCsv(
  activeTab: AllSetupTabKey,
  filtered: AllSetupData
): void {
  const dateStamp = new Date().toISOString().slice(0, 10);

  switch (activeTab) {
    case "item-info":
      exportCsvFile(
        `novaerp-mm-item-info-${dateStamp}.csv`,
        [
          "Item Code",
          "Item Name",
          "Short Name",
          "Group",
          "Item Type",
          "UoM",
          "Brand",
          "Purchase Price",
          "Sales Price",
          "Reorder Level",
          "Expirable",
          "Batch Tracked",
          "Status",
        ],
        filtered.items.map((r) => [
          r.item_code,
          r.item_name,
          r.short_name || "",
          r.group_name || "",
          r.type_name || "",
          r.uom_code ? `${r.uom_code} - ${r.uom_name}` : "",
          r.brand_name || "",
          r.purchase_price,
          r.sales_price,
          r.reorder_level,
          r.is_expirable === 1 ? "Yes" : "No",
          r.is_batch_tracked === 1 ? "Yes" : "No",
          r.is_active === 1 ? "Active" : "Inactive",
        ])
      );
      return;

    case "uom-setup":
      exportCsvFile(
        `novaerp-mm-uom-setup-${dateStamp}.csv`,
        ["UoM Code", "UoM Name", "Short Name", "Decimals", "Description", "Status"],
        filtered.uoms.map((r) => [
          r.uom_code,
          r.uom_name,
          r.short_name || "",
          r.precision_scale,
          r.description || "",
          r.is_active === 1 ? "Active" : "Inactive",
        ])
      );
      return;

    case "group-setup":
      exportCsvFile(
        `novaerp-mm-group-setup-${dateStamp}.csv`,
        ["Group Code", "Group Name", "Parent Group", "Description", "Status"],
        filtered.groups.map((r) => [
          r.group_code,
          r.group_name,
          r.parent_group_name || "Root",
          r.description || "",
          r.is_active === 1 ? "Active" : "Inactive",
        ])
      );
      return;

    case "item-type-setup":
      exportCsvFile(
        `novaerp-mm-item-type-setup-${dateStamp}.csv`,
        ["Type Code", "Type Name", "Stockable", "Description", "Status"],
        filtered.item_types.map((r) => [
          r.type_code,
          r.type_name,
          r.is_stockable === 1 ? "Stockable" : "Non-Stock",
          r.description || "",
          r.is_active === 1 ? "Active" : "Inactive",
        ])
      );
      return;

    case "return-type-setup":
      exportCsvFile(
        `novaerp-mm-return-type-setup-${dateStamp}.csv`,
        ["Return Code", "Return Name", "Category", "Affects Stock", "Description", "Status"],
        filtered.return_types.map((r) => [
          r.return_code,
          r.return_name,
          r.return_category,
          r.affects_stock === 1 ? "Yes" : "No",
          r.description || "",
          r.is_active === 1 ? "Active" : "Inactive",
        ])
      );
  }
}
