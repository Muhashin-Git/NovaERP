"use client";

import React from "react";
import { Plus } from "lucide-react";
import { RowActions, StatusBadge } from "../../all-setup/components/SetupSharedUi";
import {
  TABLE_BODY_CLASS,
  TABLE_HEAD_CLASS,
  TABLE_ROW_CLASS,
} from "../../all-setup/constants";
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
  hasQuery: boolean;
  onCreate: () => void;
  onEdit: (target: StoreEditingTarget) => void;
  onRequestDelete: (target: StoreDeleteTarget) => void;
}

function EmptyStoreRow({
  colSpan,
  tab,
  hasQuery,
  onCreate,
}: {
  colSpan: number;
  tab: StoreTabDefinition;
  hasQuery: boolean;
  onCreate: () => void;
}) {
  const Icon = tab.icon;
  return (
    <tr>
      <td colSpan={colSpan} className="px-6 py-14 text-center">
        <div className="max-w-md mx-auto space-y-3">
          <div className="mx-auto h-11 w-11 rounded-xl surface-subtle flex items-center justify-center text-indigo-600 dark:text-emerald-300">
            <Icon className="h-5 w-5" />
          </div>
          <div className="text-sm font-semibold text-slate-900 dark:text-emerald-50">
            {hasQuery
              ? `No matching ${tab.label} records`
              : `No ${tab.label} records yet`}
          </div>
          <p className="text-xs text-slate-500 dark:text-emerald-200/60 leading-relaxed">
            {hasQuery
              ? "Try adjusting your search query or status filter."
              : tab.description}
          </p>
          {!hasQuery && (
            <div className="pt-1">
              <button
                type="button"
                onClick={onCreate}
                className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-b from-indigo-600 to-indigo-700 hover:from-indigo-500 hover:to-indigo-600 dark:from-emerald-500 dark:to-[#006A4E] dark:hover:from-emerald-400 dark:hover:to-emerald-600 px-3.5 py-2 text-xs font-semibold text-white shadow-luminous dark:shadow-luminous-emerald transition"
              >
                <Plus className="h-3.5 w-3.5" />
                Add First {tab.singular}
              </button>
            </div>
          )}
        </div>
      </td>
    </tr>
  );
}

export function StoreSetupDataTable({
  activeTab,
  activeTabDef,
  filteredData,
  hasQuery,
  onCreate,
  onEdit,
  onRequestDelete,
}: StoreSetupDataTableProps) {
  return (
    <div className="overflow-x-auto">
      {activeTab === "employee-working-department" && (
        <table className="w-full text-left text-xs">
          <thead className={TABLE_HEAD_CLASS}>
            <tr>
              <th className="px-4 py-3">ID</th>
              <th className="px-4 py-3">Employee</th>
              <th className="px-4 py-3">Working Department / Store</th>
              <th className="px-4 py-3">Working Zone</th>
              <th className="px-4 py-3">Role & Shift</th>
              <th className="px-4 py-3">Permissions</th>
              <th className="px-4 py-3">Effective From</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className={TABLE_BODY_CLASS}>
            {filteredData.working_departments.length === 0 ? (
              <EmptyStoreRow
                colSpan={9}
                tab={activeTabDef}
                hasQuery={hasQuery}
                onCreate={onCreate}
              />
            ) : (
              filteredData.working_departments.map((row) => (
                <tr key={row.working_dept_no} className={TABLE_ROW_CLASS}>
                  <td className="px-4 py-3.5 font-mono text-[11px] font-semibold text-slate-500 dark:text-emerald-200/65 whitespace-nowrap tabular-nums">
                    #{row.working_dept_no}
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
                    {(row.designation || row.department) && (
                      <div className="text-[11px] text-slate-500 dark:text-emerald-200/55 mt-0.5">
                        {[row.designation, row.department].filter(Boolean).join(" · ")}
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
                      {row.working_zone}
                    </div>
                    {row.remarks && (
                      <div className="text-[11px] text-slate-500 dark:text-emerald-200/55 truncate max-w-[200px]">
                        {row.remarks}
                      </div>
                    )}
                  </td>
                  <td className="px-4 py-3.5 whitespace-nowrap">
                    <div className="font-medium text-slate-800 dark:text-emerald-100">
                      {row.access_role}
                    </div>
                    {row.shift_name && (
                      <div className="text-[10.5px] text-slate-500 dark:text-emerald-200/55">
                        {row.shift_name}
                      </div>
                    )}
                  </td>
                  <td className="px-4 py-3.5 whitespace-nowrap">
                    <div className="flex flex-wrap items-center gap-1">
                      {row.is_primary_dept === 1 && (
                        <span className="rounded-md bg-violet-50 dark:bg-violet-500/15 border border-violet-200/80 dark:border-violet-400/25 px-1.5 py-0.5 text-[10px] font-semibold text-violet-700 dark:text-violet-200">
                          Primary
                        </span>
                      )}
                      {row.can_receive === 1 && (
                        <span className="rounded-md bg-emerald-50 dark:bg-emerald-500/10 border border-emerald-200/80 dark:border-emerald-400/25 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-700 dark:text-emerald-300">
                          Receive
                        </span>
                      )}
                      {row.can_issue === 1 && (
                        <span className="rounded-md bg-sky-50 dark:bg-teal-500/15 border border-sky-200/80 dark:border-teal-400/25 px-1.5 py-0.5 text-[10px] font-semibold text-sky-700 dark:text-teal-200">
                          Issue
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
                        onEdit({ tab: "employee-working-department", record: row })
                      }
                      onDelete={() =>
                        onRequestDelete({
                          tab: "employee-working-department",
                          id: row.working_dept_no,
                          label: `${row.employee_code} — ${row.employee_name} (${row.working_zone})`,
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

      {activeTab === "employee-verifier-department" && (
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
              <EmptyStoreRow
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
                        onEdit({ tab: "employee-verifier-department", record: row })
                      }
                      onDelete={() =>
                        onRequestDelete({
                          tab: "employee-verifier-department",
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
