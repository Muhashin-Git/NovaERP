"use client";

import React from "react";
import { Loader2 } from "lucide-react";
import { formatCurrentDateTime } from "@/lib/format";
import {
  EmptyTableRow,
  RowActions,
  StatusBadge,
  TABLE_BODY_CLASS,
  TABLE_HEAD_CLASS,
  TABLE_ROW_CLASS,
} from "@/modules/shared/setup";
import type {
  StoreDeleteTarget,
  StoreEditingTarget,
  StoreSetupData,
  StoreSetupTabKey,
  StoreTabDefinition,
} from "../types";

interface StoreSetupDataTableProps {
  activeTab: StoreSetupTabKey;
  activeTabDef: StoreTabDefinition;
  filteredData: StoreSetupData;
  isLoading?: boolean;
  hasQuery: boolean;
  onCreate: () => void;
  onEdit: (target: StoreEditingTarget) => void;
  onRequestDelete: (target: StoreDeleteTarget) => void;
}

export function StoreSetupDataTable({
  activeTab,
  activeTabDef,
  filteredData,
  isLoading = false,
  hasQuery,
  onCreate,
  onEdit,
  onRequestDelete,
}: StoreSetupDataTableProps) {
  return (
    <div className="overflow-x-auto">
      {activeTab === "store-privilege" && (
        <table className="w-full text-left text-xs">
          <thead className={TABLE_HEAD_CLASS}>
            <tr>
              <th className="px-4 py-3">Workin Dept No</th>
              <th className="px-4 py-3">Employee (Emp No)</th>
              <th className="px-4 py-3">Store / Department (Dept No)</th>
              <th className="px-4 py-3">Store Type</th>
              <th className="px-4 py-3">Created At</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className={TABLE_BODY_CLASS}>
            {isLoading ? (
              <tr>
                <td colSpan={7} className="px-6 py-14 text-center">
                  <div className="inline-flex items-center gap-2 text-xs font-medium text-slate-500 dark:text-emerald-200/70">
                    <Loader2 className="h-4 w-4 animate-spin text-indigo-600 dark:text-emerald-300" />
                    Loading HR_EMPWORKINGDEPT records...
                  </div>
                </td>
              </tr>
            ) : filteredData.store_privileges.length === 0 ? (
              <EmptyTableRow
                colSpan={7}
                tab={activeTabDef}
                hasQuery={hasQuery}
                onCreate={onCreate}
              />
            ) : (
              filteredData.store_privileges.map((row) => (
                <tr key={row.workindept_no} className={TABLE_ROW_CLASS}>
                  <td className="px-4 py-3.5 font-mono text-[11px] font-semibold text-slate-500 dark:text-emerald-200/65 whitespace-nowrap tabular-nums">
                    #{row.workindept_no}
                  </td>
                  <td className="px-4 py-3.5">
                    <div className="flex items-center gap-1.5">
                      <span className="rounded-md bg-indigo-50 dark:bg-emerald-500/15 border border-indigo-200/80 dark:border-emerald-400/25 px-1.5 py-0.5 font-mono text-[10.5px] font-bold text-indigo-700 dark:text-emerald-300 tabular-nums">
                        EMP #{row.emp_no}
                      </span>
                      {row.emp_name && (
                        <span className="font-semibold text-slate-900 dark:text-emerald-50">
                          {row.emp_name}
                        </span>
                      )}
                    </div>
                    {row.emp_email && (
                      <div className="text-[11px] text-slate-500 dark:text-emerald-200/55 mt-0.5">
                        {row.emp_email}
                      </div>
                    )}
                  </td>
                  <td className="px-4 py-3.5 whitespace-nowrap">
                    <div className="flex items-center gap-1.5">
                      <span className="rounded-md bg-slate-100 dark:bg-emerald-300/[0.08] px-1.5 py-0.5 font-mono text-[10px] font-semibold text-indigo-700 dark:text-emerald-300">
                        {row.ud_dept_no || `#${row.dept_no}`}
                      </span>
                      <span className="font-semibold text-slate-800 dark:text-emerald-100">
                        {row.dept_name || `Dept #${row.dept_no}`}
                      </span>
                    </div>
                    <div className="text-[10.5px] font-mono text-slate-400 dark:text-emerald-200/45 mt-0.5 tabular-nums">
                      Dept No #{row.dept_no}
                    </div>
                  </td>
                  <td className="px-4 py-3.5 whitespace-nowrap text-slate-600 dark:text-emerald-100/75">
                    {row.dept_type || "—"}
                  </td>
                  <td className="px-4 py-3.5 font-mono text-[11px] tabular-nums text-slate-600 dark:text-emerald-100/75 whitespace-nowrap">
                    {row.created_at ? formatCurrentDateTime(row.created_at) : "—"}
                  </td>
                  <td className="px-4 py-3.5 whitespace-nowrap">
                    <StatusBadge active={row.is_active} />
                  </td>
                  <td className="px-4 py-3.5 text-right whitespace-nowrap">
                    <RowActions
                      onEdit={() =>
                        onEdit({ tab: "store-privilege", record: row })
                      }
                      onDelete={() =>
                        onRequestDelete({
                          tab: "store-privilege",
                          id: row.workindept_no,
                          label: `#${row.workindept_no} (Emp #${row.emp_no} — ${
                            row.dept_name || `Dept #${row.dept_no}`
                          })`,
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

      {activeTab === "verify-privilege" && (
        <table className="w-full text-left text-xs">
          <thead className={TABLE_HEAD_CLASS}>
            <tr>
              <th className="px-4 py-3">ID</th>
              <th className="px-4 py-3">Verifier Employee</th>
              <th className="px-4 py-3">Verifier Department / Store</th>
              <th className="px-4 py-3">Level & Scope</th>
              <th className="px-4 py-3 text-right">Approval Limit</th>
              <th className="px-4 py-3">Permissions</th>
              <th className="px-4 py-3">Effective From</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className={TABLE_BODY_CLASS}>
            {filteredData.verifier_departments.length === 0 ? (
              <EmptyTableRow
                colSpan={9}
                tab={activeTabDef}
                hasQuery={hasQuery}
                onCreate={onCreate}
              />
            ) : (
              filteredData.verifier_departments.map((row) => (
                <tr key={row.verifier_no} className={TABLE_ROW_CLASS}>
                  <td className="px-4 py-3.5 font-mono text-[11px] font-semibold text-slate-500 dark:text-emerald-200/65 whitespace-nowrap tabular-nums">
                    #{row.verifier_no}
                  </td>
                  <td className="px-4 py-3.5">
                    <div className="flex items-center gap-1.5">
                      <span className="font-mono text-[11px] font-bold text-indigo-700 dark:text-emerald-300">
                        {row.employee_code}
                      </span>
                      <span className="font-semibold text-slate-900 dark:text-emerald-50">
                        {row.employee_name}
                      </span>
                    </div>
                    {row.designation && (
                      <div className="text-[11px] text-slate-500 dark:text-emerald-200/55 mt-0.5">
                        {row.designation}
                      </div>
                    )}
                  </td>
                  <td className="px-4 py-3.5 whitespace-nowrap">
                    {row.dept_name ? (
                      <div className="flex items-center gap-1.5">
                        {row.ud_dept_no && (
                          <span className="rounded-md bg-slate-100 dark:bg-emerald-300/[0.08] px-1.5 py-0.5 font-mono text-[10px] font-semibold text-indigo-700 dark:text-emerald-300">
                            {row.ud_dept_no}
                          </span>
                        )}
                        <span className="font-medium text-slate-800 dark:text-emerald-100">
                          {row.dept_name}
                        </span>
                      </div>
                    ) : (
                      <span className="text-slate-400 dark:text-emerald-200/35">—</span>
                    )}
                  </td>
                  <td className="px-4 py-3.5">
                    <div className="font-semibold text-slate-800 dark:text-emerald-50">
                      {row.verification_level}
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-emerald-200/55 mt-0.5">
                      {row.document_scope}
                    </div>
                  </td>
                  <td className="px-4 py-3.5 text-right font-mono tabular-nums whitespace-nowrap text-slate-800 dark:text-emerald-100 font-semibold">
                    {row.max_approval_limit !== null
                      ? row.max_approval_limit.toLocaleString(undefined, {
                          minimumFractionDigits: 2,
                          maximumFractionDigits: 2,
                        })
                      : "Unlimited"}
                  </td>
                  <td className="px-4 py-3.5 whitespace-nowrap">
                    <div className="flex flex-wrap items-center gap-1">
                      {row.can_verify_req === 1 && (
                        <span className="rounded-md bg-indigo-50 dark:bg-emerald-500/15 border border-indigo-200/80 dark:border-emerald-400/25 px-1.5 py-0.5 text-[10px] font-semibold text-indigo-700 dark:text-emerald-200">
                          Verify
                        </span>
                      )}
                      {row.can_approve_issue === 1 && (
                        <span className="rounded-md bg-emerald-50 dark:bg-emerald-500/10 border border-emerald-200/80 dark:border-emerald-400/25 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-700 dark:text-emerald-300">
                          Approve
                        </span>
                      )}
                      {row.can_reject === 1 && (
                        <span className="rounded-md bg-rose-50 dark:bg-rose-500/15 border border-rose-200/80 dark:border-rose-400/25 px-1.5 py-0.5 text-[10px] font-semibold text-rose-700 dark:text-rose-200">
                          Reject
                        </span>
                      )}
                    </div>
                  </td>
                  <td className="px-4 py-3.5 font-mono text-[11px] tabular-nums text-slate-600 dark:text-emerald-100/75 whitespace-nowrap">
                    {row.effective_from || "—"}
                  </td>
                  <td className="px-4 py-3.5 whitespace-nowrap">
                    <StatusBadge active={row.is_active} />
                  </td>
                  <td className="px-4 py-3.5 text-right whitespace-nowrap">
                    <RowActions
                      onEdit={() =>
                        onEdit({ tab: "verify-privilege", record: row })
                      }
                      onDelete={() =>
                        onRequestDelete({
                          tab: "verify-privilege",
                          id: row.verifier_no,
                          label: `${row.employee_code} — ${row.employee_name}`,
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
