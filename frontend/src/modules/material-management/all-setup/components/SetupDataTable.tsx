"use client";

import React from "react";
import { formatCurrentDateTime } from "@/lib/format";
import {
  BoolPill,
  EmptyTableRow,
  RowActions,
  StatusBadge,
  TABLE_BODY_CLASS,
  TABLE_HEAD_CLASS,
  TABLE_ROW_CLASS,
} from "@/modules/shared/setup";
import {
  ITEM_METHOD_OPTIONS,
  ITEM_PRODUCT_TYPE_OPTIONS,
  resolveLookupLabel,
} from "../constants";
import type {
  AllSetupData,
  AllSetupTabKey,
  DeleteTarget,
  EditingRecord,
  TabDefinition,
} from "../types";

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
              <th className="px-4 py-3">Item No</th>
              <th className="px-4 py-3">UD Item No</th>
              <th className="px-4 py-3">Item Name</th>
              <th className="px-4 py-3">Classification</th>
              <th className="px-4 py-3">UoM / Method</th>
              <th className="px-4 py-3">Identify</th>
              <th className="px-4 py-3">Price / MRP</th>
              <th className="px-4 py-3">Controls</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className={TABLE_BODY_CLASS}>
            {filteredData.items.length === 0 ? (
              <EmptyTableRow
                colSpan={10}
                tab={activeTabDef}
                hasQuery={hasQuery}
                onCreate={onCreate}
              />
            ) : (
              filteredData.items.map((row) => {
                const productTypeLabel = resolveLookupLabel(
                  ITEM_PRODUCT_TYPE_OPTIONS,
                  row.product_type_no
                );
                const methodLabel = resolveLookupLabel(ITEM_METHOD_OPTIONS, row.method_no);
                const classificationParts = [
                  row.group_name,
                  row.type_name,
                  productTypeLabel,
                ].filter(Boolean);

                return (
                  <tr key={row.item_no} className={TABLE_ROW_CLASS}>
                    <td className="px-4 py-3.5 font-mono text-[11px] font-semibold text-slate-500 dark:text-emerald-200/65 whitespace-nowrap">
                      #{row.item_no}
                    </td>
                    <td className="px-4 py-3.5 font-mono text-[11.5px] font-semibold text-indigo-700 dark:text-emerald-300 whitespace-nowrap">
                      {row.ud_item_no}
                    </td>
                    <td className="px-4 py-3.5">
                      <div className="font-semibold text-slate-900 dark:text-emerald-50">
                        {row.item_name || "—"}
                      </div>
                      {(row.parent_item_name || row.description) && (
                        <div className="text-[11px] text-slate-500 dark:text-emerald-200/55 mt-0.5 max-w-xs truncate">
                          {[
                            row.parent_item_name
                              ? `Parent: ${row.parent_item_name}`
                              : null,
                            row.description,
                          ]
                            .filter(Boolean)
                            .join(" · ")}
                        </div>
                      )}
                    </td>
                    <td className="px-4 py-3.5 text-slate-700 dark:text-emerald-100/80 whitespace-nowrap">
                      {classificationParts.length > 0 ? (
                        <div className="space-y-0.5">
                          <div>{classificationParts[0]}</div>
                          {classificationParts.length > 1 && (
                            <div className="text-[10.5px] text-slate-400 dark:text-emerald-200/50">
                              {classificationParts.slice(1).join(" · ")}
                            </div>
                          )}
                        </div>
                      ) : (
                        <span className="text-slate-400 dark:text-emerald-200/35">—</span>
                      )}
                    </td>
                    <td className="px-4 py-3.5 whitespace-nowrap">
                      <div className="flex flex-col gap-0.5">
                        {row.uom_code ? (
                          <span className="w-fit rounded-md bg-slate-100 dark:bg-emerald-300/[0.08] px-2 py-0.5 font-mono text-[10.5px] font-semibold text-slate-700 dark:text-emerald-200">
                            {row.uom_code}
                          </span>
                        ) : row.uom_no ? (
                          <span className="text-[11px] text-slate-600 dark:text-emerald-100/75">
                            UoM #{row.uom_no}
                          </span>
                        ) : (
                          <span className="text-slate-400 dark:text-emerald-200/35">—</span>
                        )}
                        {methodLabel && (
                          <span className="text-[10.5px] text-slate-500 dark:text-emerald-200/55">
                            {methodLabel}
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="px-4 py-3.5 whitespace-nowrap">
                      <span
                        className={`inline-flex items-center rounded-md border px-2 py-0.5 text-[10.5px] font-semibold ${
                          row.identify_type === "U"
                            ? "bg-violet-50 dark:bg-violet-500/15 border-violet-200/80 dark:border-violet-400/30 text-violet-700 dark:text-violet-200"
                            : "bg-slate-100 dark:bg-emerald-300/[0.08] border-slate-200/80 dark:border-emerald-300/[0.14] text-slate-700 dark:text-emerald-200"
                        }`}
                      >
                        {row.identify_type === "U" ? "Unique (U)" : "Group (G)"}
                      </span>
                    </td>
                    <td className="px-4 py-3.5 tabular-nums whitespace-nowrap text-slate-700 dark:text-emerald-100/80">
                      <div>
                        <span>{row.price !== null ? row.price.toFixed(2) : "—"}</span>
                        <span className="text-slate-400 mx-1">/</span>
                        <span>{row.mrp !== null ? row.mrp.toFixed(2) : "—"}</span>
                      </div>
                      {row.reorder_level !== null && (
                        <div className="text-[10.5px] text-slate-400 dark:text-emerald-200/50">
                          Reorder: {row.reorder_level}
                        </div>
                      )}
                    </td>
                    <td className="px-4 py-3.5 whitespace-nowrap">
                      <div className="flex flex-wrap items-center gap-1 max-w-[170px]">
                        {row.is_item === 1 && (
                          <span className="rounded-md bg-indigo-50 dark:bg-emerald-500/15 border border-indigo-200/80 dark:border-emerald-400/25 px-1.5 py-0.5 text-[10px] font-semibold text-indigo-700 dark:text-emerald-200">
                            Item
                          </span>
                        )}
                        {row.is_expireable === 1 && (
                          <span className="rounded-md bg-amber-50 dark:bg-amber-500/15 border border-amber-200/80 dark:border-amber-400/25 px-1.5 py-0.5 text-[10px] font-semibold text-amber-700 dark:text-amber-300">
                            Expiry
                          </span>
                        )}
                        {row.is_batch_required === 1 && (
                          <span className="rounded-md bg-sky-50 dark:bg-teal-500/15 border border-sky-200/80 dark:border-teal-400/25 px-1.5 py-0.5 text-[10px] font-semibold text-sky-700 dark:text-teal-200">
                            Batch
                          </span>
                        )}
                        {row.is_replaceable === 1 && (
                          <span className="rounded-md bg-emerald-50 dark:bg-emerald-500/10 border border-emerald-200/80 dark:border-emerald-400/25 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-700 dark:text-emerald-300">
                            Replaceable
                          </span>
                        )}
                        {row.is_item === 0 &&
                          row.is_expireable === 0 &&
                          row.is_batch_required === 0 &&
                          row.is_replaceable === 0 && (
                            <span className="text-[11px] text-slate-400 dark:text-emerald-200/40">
                              Standard
                            </span>
                          )}
                      </div>
                    </td>
                    <td className="px-4 py-3.5 whitespace-nowrap">
                      <StatusBadge active={row.is_active} />
                    </td>
                    <td className="px-4 py-3.5 text-right whitespace-nowrap">
                      <RowActions
                        onEdit={() => onEdit({ tab: "item-info", record: row })}
                        onDelete={() =>
                          onRequestDelete({
                            tab: "item-info",
                            id: row.item_no,
                            label: `${row.ud_item_no}${row.item_name ? ` — ${row.item_name}` : ""}`,
                          })
                        }
                      />
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      )}

      {activeTab === "uom-setup" && (
        <table className="w-full text-left text-xs">
          <thead className={TABLE_HEAD_CLASS}>
            <tr>
              <th className="px-5 py-3">UoM No</th>
              <th className="px-5 py-3">UoM Code</th>
              <th className="px-5 py-3">UoM Name</th>
              <th className="px-5 py-3">Is Fraction</th>
              <th className="px-5 py-3">Description</th>
              <th className="px-5 py-3">Created At</th>
              <th className="px-5 py-3">Status</th>
              <th className="px-5 py-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className={TABLE_BODY_CLASS}>
            {filteredData.uoms.length === 0 ? (
              <EmptyTableRow
                colSpan={8}
                tab={activeTabDef}
                hasQuery={hasQuery}
                onCreate={onCreate}
              />
            ) : (
              filteredData.uoms.map((row) => (
                <tr key={row.uom_no} className={TABLE_ROW_CLASS}>
                  <td className="px-5 py-3.5 font-mono text-[11px] font-semibold text-slate-500 dark:text-emerald-200/65 whitespace-nowrap tabular-nums">
                    #{row.uom_no}
                  </td>
                  <td className="px-5 py-3.5 font-mono text-[11.5px] font-semibold text-indigo-700 dark:text-emerald-300 whitespace-nowrap">
                    {row.uom_code}
                  </td>
                  <td className="px-5 py-3.5 font-semibold text-slate-900 dark:text-emerald-50">
                    {row.uom_name}
                  </td>
                  <td className="px-5 py-3.5 whitespace-nowrap">
                    <BoolPill
                      value={row.is_fraction === "Y" ? 1 : 0}
                      yesLabel="Yes (Y)"
                      noLabel="No (N)"
                    />
                  </td>
                  <td className="px-5 py-3.5 text-slate-500 dark:text-emerald-200/60 max-w-xs truncate">
                    {row.description || "—"}
                  </td>
                  <td className="px-5 py-3.5 font-mono text-[11px] tabular-nums text-slate-500 dark:text-emerald-200/60 whitespace-nowrap">
                    {formatCurrentDateTime(row.created_at) || "—"}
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
              <th className="px-5 py-3">Group No</th>
              <th className="px-5 py-3">Group Name</th>
              <th className="px-5 py-3">Description</th>
              <th className="px-5 py-3">Created At</th>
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
                  <td className="px-5 py-3.5 font-mono text-[11px] font-semibold text-slate-500 dark:text-emerald-200/65 whitespace-nowrap tabular-nums">
                    #{row.group_no}
                  </td>
                  <td className="px-5 py-3.5 font-semibold text-slate-900 dark:text-emerald-50">
                    {row.group_name}
                  </td>
                  <td className="px-5 py-3.5 text-slate-500 dark:text-emerald-200/60 max-w-md truncate">
                    {row.description || "—"}
                  </td>
                  <td className="px-5 py-3.5 font-mono text-[11px] tabular-nums text-slate-500 dark:text-emerald-200/60 whitespace-nowrap">
                    {formatCurrentDateTime(row.created_at) || "—"}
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
                          label: `#${row.group_no} — ${row.group_name}`,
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
              <th className="px-5 py-3">Type No</th>
              <th className="px-5 py-3">Type Name</th>
              <th className="px-5 py-3">Description</th>
              <th className="px-5 py-3">Created At</th>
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
                <tr key={row.type_no} className={TABLE_ROW_CLASS}>
                  <td className="px-5 py-3.5 font-mono text-[11px] font-semibold text-slate-500 dark:text-emerald-200/65 whitespace-nowrap tabular-nums">
                    #{row.type_no}
                  </td>
                  <td className="px-5 py-3.5 font-semibold text-slate-900 dark:text-emerald-50">
                    {row.type_name}
                  </td>
                  <td className="px-5 py-3.5 text-slate-500 dark:text-emerald-200/60 max-w-md truncate">
                    {row.description || "—"}
                  </td>
                  <td className="px-5 py-3.5 font-mono text-[11px] tabular-nums text-slate-500 dark:text-emerald-200/60 whitespace-nowrap">
                    {formatCurrentDateTime(row.created_at) || "—"}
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
                          id: row.type_no,
                          label: `#${row.type_no} — ${row.type_name}`,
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
              <th className="px-5 py-3">Return Type No</th>
              <th className="px-5 py-3">Return Type Name</th>
              <th className="px-5 py-3">Description</th>
              <th className="px-5 py-3">Created At</th>
              <th className="px-5 py-3">Status</th>
              <th className="px-5 py-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className={TABLE_BODY_CLASS}>
            {filteredData.return_types.length === 0 ? (
              <EmptyTableRow
                colSpan={6}
                tab={activeTabDef}
                hasQuery={hasQuery}
                onCreate={onCreate}
              />
            ) : (
              filteredData.return_types.map((row) => (
                <tr key={row.rettype_no} className={TABLE_ROW_CLASS}>
                  <td className="px-5 py-3.5 font-mono text-[11px] font-semibold text-slate-500 dark:text-emerald-200/65 whitespace-nowrap tabular-nums">
                    #{row.rettype_no}
                  </td>
                  <td className="px-5 py-3.5 font-semibold text-slate-900 dark:text-emerald-50 whitespace-nowrap">
                    {row.rettype_name}
                  </td>
                  <td className="px-5 py-3.5 text-slate-500 dark:text-emerald-200/60 max-w-md truncate">
                    {row.description || "—"}
                  </td>
                  <td className="px-5 py-3.5 font-mono text-[11px] tabular-nums text-slate-500 dark:text-emerald-200/60 whitespace-nowrap">
                    {formatCurrentDateTime(row.created_at) || "—"}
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
                          id: row.rettype_no,
                          label: `#${row.rettype_no} — ${row.rettype_name}`,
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
