"use client";

import React from "react";
import { TABLE_BODY_CLASS, TABLE_HEAD_CLASS, TABLE_ROW_CLASS } from "../constants";
import type {
  AllSetupData,
  AllSetupTabKey,
  DeleteTarget,
  EditingRecord,
  TabDefinition,
} from "../types";
import { BoolPill, EmptyTableRow, RowActions, StatusBadge } from "./SetupSharedUi";

interface SetupDataTableProps {
  activeTab: AllSetupTabKey;
  activeTabDef: TabDefinition;
  filteredData: AllSetupData;
  hasQuery: boolean;
  onCreate: () => void;
  onEdit: (target: EditingRecord) => void;
  onRequestDelete: (target: DeleteTarget) => void;
}

export function SetupDataTable({
  activeTab,
  activeTabDef,
  filteredData,
  hasQuery,
  onCreate,
  onEdit,
  onRequestDelete,
}: SetupDataTableProps) {
  return (
    <div className="overflow-x-auto">
      {activeTab === "item-info" && (
        <table className="w-full text-left text-xs">
          <thead className={TABLE_HEAD_CLASS}>
            <tr>
              <th className="px-5 py-3">Item Code</th>
              <th className="px-5 py-3">Item Name</th>
              <th className="px-5 py-3">Group</th>
              <th className="px-5 py-3">Item Type</th>
              <th className="px-5 py-3">UoM</th>
              <th className="px-5 py-3">Price (Buy / Sell)</th>
              <th className="px-5 py-3">Tracking</th>
              <th className="px-5 py-3">Status</th>
              <th className="px-5 py-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className={TABLE_BODY_CLASS}>
            {filteredData.items.length === 0 ? (
              <EmptyTableRow
                colSpan={9}
                tab={activeTabDef}
                hasQuery={hasQuery}
                onCreate={onCreate}
              />
            ) : (
              filteredData.items.map((row) => (
                <tr key={row.item_no} className={TABLE_ROW_CLASS}>
                  <td className="px-5 py-3.5 font-mono text-[11.5px] font-semibold text-indigo-700 dark:text-emerald-300 whitespace-nowrap">
                    {row.item_code}
                  </td>
                  <td className="px-5 py-3.5">
                    <div className="font-semibold text-slate-900 dark:text-emerald-50">
                      {row.item_name}
                    </div>
                    {(row.short_name || row.brand_name) && (
                      <div className="text-[11px] text-slate-500 dark:text-emerald-200/55 mt-0.5">
                        {[row.short_name, row.brand_name].filter(Boolean).join(" · ")}
                      </div>
                    )}
                  </td>
                  <td className="px-5 py-3.5 text-slate-700 dark:text-emerald-100/80 whitespace-nowrap">
                    {row.group_name ?? (
                      <span className="text-slate-400 dark:text-emerald-200/35">—</span>
                    )}
                  </td>
                  <td className="px-5 py-3.5 text-slate-700 dark:text-emerald-100/80 whitespace-nowrap">
                    {row.type_name ?? (
                      <span className="text-slate-400 dark:text-emerald-200/35">—</span>
                    )}
                  </td>
                  <td className="px-5 py-3.5 whitespace-nowrap">
                    {row.uom_code ? (
                      <span className="rounded-md bg-slate-100 dark:bg-emerald-300/[0.08] px-2 py-0.5 font-mono text-[11px] font-semibold text-slate-700 dark:text-emerald-200">
                        {row.uom_code}
                      </span>
                    ) : (
                      <span className="text-slate-400 dark:text-emerald-200/35">—</span>
                    )}
                  </td>
                  <td className="px-5 py-3.5 tabular-nums whitespace-nowrap text-slate-700 dark:text-emerald-100/80">
                    <span>{row.purchase_price.toFixed(2)}</span>
                    <span className="text-slate-400 mx-1">/</span>
                    <span>{row.sales_price.toFixed(2)}</span>
                  </td>
                  <td className="px-5 py-3.5 whitespace-nowrap">
                    <div className="flex items-center gap-1">
                      {row.is_expirable === 1 && (
                        <span className="rounded-md bg-amber-50 dark:bg-amber-500/15 border border-amber-200/80 dark:border-amber-400/25 px-1.5 py-0.5 text-[10px] font-semibold text-amber-700 dark:text-amber-300">
                          Expiry
                        </span>
                      )}
                      {row.is_batch_tracked === 1 && (
                        <span className="rounded-md bg-sky-50 dark:bg-teal-500/15 border border-sky-200/80 dark:border-teal-400/25 px-1.5 py-0.5 text-[10px] font-semibold text-sky-700 dark:text-teal-200">
                          Batch
                        </span>
                      )}
                      {row.is_expirable === 0 && row.is_batch_tracked === 0 && (
                        <span className="text-[11px] text-slate-400 dark:text-emerald-200/40">
                          Standard
                        </span>
                      )}
                    </div>
                  </td>
                  <td className="px-5 py-3.5 whitespace-nowrap">
                    <StatusBadge active={row.is_active} />
                  </td>
                  <td className="px-5 py-3.5 text-right whitespace-nowrap">
                    <RowActions
                      onEdit={() => onEdit({ tab: "item-info", record: row })}
                      onDelete={() =>
                        onRequestDelete({
                          tab: "item-info",
                          id: row.item_no,
                          label: `${row.item_code} — ${row.item_name}`,
                        })
                      }
                    />
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      )}

      {activeTab === "uom-setup" && (
        <table className="w-full text-left text-xs">
          <thead className={TABLE_HEAD_CLASS}>
            <tr>
              <th className="px-5 py-3">UoM Code</th>
              <th className="px-5 py-3">UoM Name</th>
              <th className="px-5 py-3">Short Name</th>
              <th className="px-5 py-3">Decimal Precision</th>
              <th className="px-5 py-3">Description</th>
              <th className="px-5 py-3">Status</th>
              <th className="px-5 py-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className={TABLE_BODY_CLASS}>
            {filteredData.uoms.length === 0 ? (
              <EmptyTableRow
                colSpan={7}
                tab={activeTabDef}
                hasQuery={hasQuery}
                onCreate={onCreate}
              />
            ) : (
              filteredData.uoms.map((row) => (
                <tr key={row.uom_no} className={TABLE_ROW_CLASS}>
                  <td className="px-5 py-3.5 font-mono text-[11.5px] font-semibold text-indigo-700 dark:text-emerald-300 whitespace-nowrap">
                    {row.uom_code}
                  </td>
                  <td className="px-5 py-3.5 font-semibold text-slate-900 dark:text-emerald-50">
                    {row.uom_name}
                  </td>
                  <td className="px-5 py-3.5 text-slate-600 dark:text-emerald-100/75">
                    {row.short_name || "—"}
                  </td>
                  <td className="px-5 py-3.5 tabular-nums text-slate-700 dark:text-emerald-100/80">
                    {row.precision_scale} decimal{row.precision_scale === 1 ? "" : "s"}
                  </td>
                  <td className="px-5 py-3.5 text-slate-500 dark:text-emerald-200/60 max-w-xs truncate">
                    {row.description || "—"}
                  </td>
                  <td className="px-5 py-3.5 whitespace-nowrap">
                    <StatusBadge active={row.is_active} />
                  </td>
                  <td className="px-5 py-3.5 text-right whitespace-nowrap">
                    <RowActions
                      onEdit={() => onEdit({ tab: "uom-setup", record: row })}
                      onDelete={() =>
                        onRequestDelete({
                          tab: "uom-setup",
                          id: row.uom_no,
                          label: `${row.uom_code} — ${row.uom_name}`,
                        })
                      }
                    />
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      )}

      {activeTab === "group-setup" && (
        <table className="w-full text-left text-xs">
          <thead className={TABLE_HEAD_CLASS}>
            <tr>
              <th className="px-5 py-3">Group Code</th>
              <th className="px-5 py-3">Group Name</th>
              <th className="px-5 py-3">Parent Group</th>
              <th className="px-5 py-3">Description</th>
              <th className="px-5 py-3">Status</th>
              <th className="px-5 py-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className={TABLE_BODY_CLASS}>
            {filteredData.groups.length === 0 ? (
              <EmptyTableRow
                colSpan={6}
                tab={activeTabDef}
                hasQuery={hasQuery}
                onCreate={onCreate}
              />
            ) : (
              filteredData.groups.map((row) => (
                <tr key={row.group_no} className={TABLE_ROW_CLASS}>
                  <td className="px-5 py-3.5 font-mono text-[11.5px] font-semibold text-indigo-700 dark:text-emerald-300 whitespace-nowrap">
                    {row.group_code}
                  </td>
                  <td className="px-5 py-3.5 font-semibold text-slate-900 dark:text-emerald-50">
                    {row.group_name}
                  </td>
                  <td className="px-5 py-3.5">
                    {row.parent_group_name ? (
                      <span className="inline-flex items-center rounded-md bg-slate-100 dark:bg-emerald-300/[0.08] px-2 py-0.5 text-[11px] font-medium text-slate-700 dark:text-emerald-100">
                        {row.parent_group_name}
                      </span>
                    ) : (
                      <span className="text-[11px] text-slate-400 dark:text-emerald-200/45">
                        Top-Level Group
                      </span>
                    )}
                  </td>
                  <td className="px-5 py-3.5 text-slate-500 dark:text-emerald-200/60 max-w-xs truncate">
                    {row.description || "—"}
                  </td>
                  <td className="px-5 py-3.5 whitespace-nowrap">
                    <StatusBadge active={row.is_active} />
                  </td>
                  <td className="px-5 py-3.5 text-right whitespace-nowrap">
                    <RowActions
                      onEdit={() => onEdit({ tab: "group-setup", record: row })}
                      onDelete={() =>
                        onRequestDelete({
                          tab: "group-setup",
                          id: row.group_no,
                          label: `${row.group_code} — ${row.group_name}`,
                        })
                      }
                    />
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      )}

      {activeTab === "item-type-setup" && (
        <table className="w-full text-left text-xs">
          <thead className={TABLE_HEAD_CLASS}>
            <tr>
              <th className="px-5 py-3">Type Code</th>
              <th className="px-5 py-3">Item Type Name</th>
              <th className="px-5 py-3">Inventory Tracking</th>
              <th className="px-5 py-3">Description</th>
              <th className="px-5 py-3">Status</th>
              <th className="px-5 py-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className={TABLE_BODY_CLASS}>
            {filteredData.item_types.length === 0 ? (
              <EmptyTableRow
                colSpan={6}
                tab={activeTabDef}
                hasQuery={hasQuery}
                onCreate={onCreate}
              />
            ) : (
              filteredData.item_types.map((row) => (
                <tr key={row.item_type_no} className={TABLE_ROW_CLASS}>
                  <td className="px-5 py-3.5 font-mono text-[11.5px] font-semibold text-indigo-700 dark:text-emerald-300 whitespace-nowrap">
                    {row.type_code}
                  </td>
                  <td className="px-5 py-3.5 font-semibold text-slate-900 dark:text-emerald-50">
                    {row.type_name}
                  </td>
                  <td className="px-5 py-3.5 whitespace-nowrap">
                    <BoolPill
                      value={row.is_stockable}
                      yesLabel="Stockable"
                      noLabel="Non-Stock"
                    />
                  </td>
                  <td className="px-5 py-3.5 text-slate-500 dark:text-emerald-200/60 max-w-xs truncate">
                    {row.description || "—"}
                  </td>
                  <td className="px-5 py-3.5 whitespace-nowrap">
                    <StatusBadge active={row.is_active} />
                  </td>
                  <td className="px-5 py-3.5 text-right whitespace-nowrap">
                    <RowActions
                      onEdit={() => onEdit({ tab: "item-type-setup", record: row })}
                      onDelete={() =>
                        onRequestDelete({
                          tab: "item-type-setup",
                          id: row.item_type_no,
                          label: `${row.type_code} — ${row.type_name}`,
                        })
                      }
                    />
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      )}

      {activeTab === "return-type-setup" && (
        <table className="w-full text-left text-xs">
          <thead className={TABLE_HEAD_CLASS}>
            <tr>
              <th className="px-5 py-3">Return Code</th>
              <th className="px-5 py-3">Return Type Name</th>
              <th className="px-5 py-3">Category</th>
              <th className="px-5 py-3">Affects Stock</th>
              <th className="px-5 py-3">Description</th>
              <th className="px-5 py-3">Status</th>
              <th className="px-5 py-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className={TABLE_BODY_CLASS}>
            {filteredData.return_types.length === 0 ? (
              <EmptyTableRow
                colSpan={7}
                tab={activeTabDef}
                hasQuery={hasQuery}
                onCreate={onCreate}
              />
            ) : (
              filteredData.return_types.map((row) => (
                <tr key={row.return_type_no} className={TABLE_ROW_CLASS}>
                  <td className="px-5 py-3.5 font-mono text-[11.5px] font-semibold text-indigo-700 dark:text-emerald-300 whitespace-nowrap">
                    {row.return_code}
                  </td>
                  <td className="px-5 py-3.5 font-semibold text-slate-900 dark:text-emerald-50">
                    {row.return_name}
                  </td>
                  <td className="px-5 py-3.5 whitespace-nowrap">
                    <span className="inline-flex items-center rounded-md bg-sky-50 dark:bg-teal-500/15 border border-sky-200/80 dark:border-teal-400/25 px-2 py-0.5 text-[10.5px] font-semibold text-sky-700 dark:text-teal-200">
                      {row.return_category}
                    </span>
                  </td>
                  <td className="px-5 py-3.5 whitespace-nowrap">
                    <BoolPill
                      value={row.affects_stock}
                      yesLabel="Adjusts Stock"
                      noLabel="No Stock Impact"
                    />
                  </td>
                  <td className="px-5 py-3.5 text-slate-500 dark:text-emerald-200/60 max-w-xs truncate">
                    {row.description || "—"}
                  </td>
                  <td className="px-5 py-3.5 whitespace-nowrap">
                    <StatusBadge active={row.is_active} />
                  </td>
                  <td className="px-5 py-3.5 text-right whitespace-nowrap">
                    <RowActions
                      onEdit={() => onEdit({ tab: "return-type-setup", record: row })}
                      onDelete={() =>
                        onRequestDelete({
                          tab: "return-type-setup",
                          id: row.return_type_no,
                          label: `${row.return_code} — ${row.return_name}`,
                        })
                      }
                    />
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      )}
    </div>
  );
}
