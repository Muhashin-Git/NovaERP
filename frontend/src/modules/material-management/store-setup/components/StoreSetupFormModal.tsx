"use client";

import React, { useMemo } from "react";
import { CalendarClock, KeyRound } from "lucide-react";
import { FormModalDialog } from "@/components/ui/ModalDialog";
import {
  INPUT_CLASS,
  LABEL_CLASS,
  READONLY_INPUT_CLASS,
  SearchableSelect,
  ToggleSwitch,
  type SelectOption,
} from "@/modules/shared/setup";
import {
  DEPT_TYPE_OPTIONS,
  VERIFICATION_LEVEL_OPTIONS,
  VERIFICATION_SCOPE_OPTIONS,
} from "../constants";
import type {
  EmployeeOption,
  EmployeeVerifierDeptFormState,
  StoreFormState,
  StorePrivilegeFormState,
  StoreRecord,
  StoreSetupForms,
  StoreSetupTabKey,
  StoreTabDefinition,
} from "../types";

interface StoreSetupFormModalProps {
  open: boolean;
  isEditing: boolean;
  isSaving?: boolean;
  activeTab: StoreSetupTabKey;
  activeTabDef: StoreTabDefinition;
  formError: string | null;
  forms: StoreSetupForms;
  activeStores: StoreRecord[];
  parentStoreOptions: StoreRecord[];
  employeeOptions: EmployeeOption[];
  onClose: () => void;
  onSubmit: (e: React.FormEvent) => void;
  onJumpToTab: (tab: StoreSetupTabKey) => void;
  onChangeStore: (patch: Partial<StoreFormState>) => void;
  onChangeStorePrivilege: (patch: Partial<StorePrivilegeFormState>) => void;
  onChangeVerifierDept: (patch: Partial<EmployeeVerifierDeptFormState>) => void;
}

function SectionHeader({ title, subtitle }: { title: string; subtitle?: string }) {
  return (
    <div className="sm:col-span-2 lg:col-span-3 flex items-baseline justify-between gap-2 pb-1.5 border-b border-slate-200/75 dark:border-emerald-300/[0.1]">
      <h3 className="text-[11px] font-bold uppercase tracking-wider text-indigo-700 dark:text-emerald-300">
        {title}
      </h3>
      {subtitle && (
        <span className="text-[10.5px] text-slate-400 dark:text-emerald-200/50">
          {subtitle}
        </span>
      )}
    </div>
  );
}

export function StoreSetupFormModal({
  open,
  isEditing,
  isSaving = false,
  activeTab,
  activeTabDef,
  formError,
  forms,
  activeStores,
  parentStoreOptions,
  employeeOptions,
  onClose,
  onSubmit,
  onJumpToTab,
  onChangeStore,
  onChangeStorePrivilege,
  onChangeVerifierDept,
}: StoreSetupFormModalProps) {
  const parentOptions = useMemo<SelectOption[]>(
    () =>
      parentStoreOptions.map((s) => ({
        value: String(s.dept_no),
        code: s.ud_dept_no || `#${s.dept_no}`,
        label: s.dept_name,
        sublabel: s.dept_type || undefined,
      })),
    [parentStoreOptions]
  );

  const assignedStoreOptions = useMemo<SelectOption[]>(
    () =>
      activeStores.map((s) => ({
        value: String(s.dept_no),
        code: s.ud_dept_no || `#${s.dept_no}`,
        label: s.dept_name,
        sublabel: [s.dept_type, s.dept_location].filter(Boolean).join(" · ") || undefined,
      })),
    [activeStores]
  );

  const employeeSelectOptions = useMemo<SelectOption[]>(
    () =>
      employeeOptions.map((emp) => ({
        value: String(emp.emp_no),
        code: `#${emp.emp_no}`,
        label: emp.full_name,
        sublabel: `${emp.email} · ${emp.role}`,
      })),
    [employeeOptions]
  );

  const tableBadge =
    activeTab === "store-setup"
      ? "HR_DEPTINFO"
      : activeTab === "store-privilege"
      ? "HR_EMPWORKINGDEPT"
      : "HR_EMPVERIFYDEPT";

  return (
    <FormModalDialog
      open={open}
      size={activeTab === "store-privilege" ? "md" : "lg"}
      title={isEditing ? `Edit ${activeTabDef.singular}` : `New ${activeTabDef.singular}`}
      isEditing={isEditing}
      moduleLabel="Store Setup"
      tabLabel={activeTabDef.label}
      tableBadge={tableBadge}
      icon={activeTabDef.icon}
      isSaving={isSaving}
      submitLabel={isEditing ? "Save Changes" : `Create ${activeTabDef.singular}`}
      formError={formError}
      onClose={onClose}
      onSubmit={onSubmit}
    >

          {activeTab === "store-setup" && (
            <div className="space-y-5">
              {/* Section 1: Store / Department Identity */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                <SectionHeader
                  title="Store / Department Identity"
                  subtitle="HR_DEPTINFO · Primary Key & General Info"
                />

                <div>
                  <label className={LABEL_CLASS}>Dept / Store No (Primary Key)</label>
                  <div className="relative">
                    <KeyRound className="h-3.5 w-3.5 text-slate-400 dark:text-emerald-200/50 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      readOnly
                      disabled
                      value={
                        forms.store.dept_no !== null
                          ? `#${forms.store.dept_no}`
                          : "Auto Increment"
                      }
                      className={`${READONLY_INPUT_CLASS} pl-8 font-mono font-semibold`}
                    />
                  </div>
                </div>

                <div>
                  <label className={LABEL_CLASS}>UD Dept / Store Code</label>
                  <input
                    type="text"
                    maxLength={24}
                    placeholder="e.g. STR-MAIN-01"
                    value={forms.store.ud_dept_no}
                    onChange={(e) => onChangeStore({ ud_dept_no: e.target.value })}
                    className={`${INPUT_CLASS} font-mono uppercase`}
                  />
                </div>

                <div>
                  <label className={LABEL_CLASS}>Created At (Current Date Time)</label>
                  <div className="relative">
                    <CalendarClock className="h-3.5 w-3.5 text-slate-400 dark:text-emerald-200/50 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      readOnly
                      disabled
                      value={forms.store.created_at}
                      className={`${READONLY_INPUT_CLASS} pl-8 font-mono tabular-nums`}
                    />
                  </div>
                </div>

                <div className="sm:col-span-2">
                  <label className={LABEL_CLASS}>Store / Department Name *</label>
                  <input
                    type="text"
                    required
                    maxLength={150}
                    placeholder="e.g. Central Medical Warehouse"
                    value={forms.store.dept_name}
                    onChange={(e) => onChangeStore({ dept_name: e.target.value })}
                    className={INPUT_CLASS}
                  />
                </div>

                <div>
                  <label className={LABEL_CLASS}>Effective Date</label>
                  <input
                    type="date"
                    value={forms.store.effective_date}
                    onChange={(e) => onChangeStore({ effective_date: e.target.value })}
                    className={`${INPUT_CLASS} font-mono tabular-nums`}
                  />
                </div>
              </div>

              {/* Section 2: Classification, Hierarchy & Contact */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                <SectionHeader
                  title="Classification, Location & Manager"
                  subtitle="Hierarchy, Type & Contact Details"
                />

                <div>
                  <label className={LABEL_CLASS}>Dept / Store Type</label>
                  <SearchableSelect
                    value={forms.store.dept_type}
                    onChange={(value) => onChangeStore({ dept_type: value })}
                    options={DEPT_TYPE_OPTIONS}
                    placeholder="Select store / dept type..."
                    searchPlaceholder="Search store type..."
                  />
                </div>

                <div>
                  <label className={LABEL_CLASS}>Parent Store / Dept</label>
                  <SearchableSelect
                    value={forms.store.parent_dept_no}
                    onChange={(value) => onChangeStore({ parent_dept_no: value })}
                    options={parentOptions}
                    placeholder="Top-level (no parent)"
                    searchPlaceholder="Search parent store..."
                    emptyMessage="No parent stores available"
                  />
                </div>

                <div>
                  <label className={LABEL_CLASS}>Location</label>
                  <input
                    type="text"
                    maxLength={200}
                    placeholder="e.g. Building A, Ground Floor"
                    value={forms.store.dept_location}
                    onChange={(e) => onChangeStore({ dept_location: e.target.value })}
                    className={INPUT_CLASS}
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className={LABEL_CLASS}>Manager / In-Charge</label>
                  <input
                    type="text"
                    maxLength={75}
                    placeholder="e.g. Md. Farhan Kabir"
                    value={forms.store.dept_manager}
                    onChange={(e) => onChangeStore({ dept_manager: e.target.value })}
                    className={INPUT_CLASS}
                  />
                </div>

                <div>
                  <label className={LABEL_CLASS}>Phone No</label>
                  <input
                    type="text"
                    maxLength={20}
                    placeholder="e.g. +880-1700-000000"
                    value={forms.store.dept_phone_no}
                    onChange={(e) => onChangeStore({ dept_phone_no: e.target.value })}
                    className={`${INPUT_CLASS} font-mono`}
                  />
                </div>

                <div className="sm:col-span-2 lg:col-span-3">
                  <label className={LABEL_CLASS}>Description</label>
                  <textarea
                    rows={2}
                    maxLength={500}
                    placeholder="Storage guidelines, handling rules, or department notes..."
                    value={forms.store.description}
                    onChange={(e) => onChangeStore({ description: e.target.value })}
                    className={INPUT_CLASS}
                  />
                </div>
              </div>

              {/* Section 3: Store Transaction Permissions & Status */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                <SectionHeader
                  title="Operational Permissions & Status"
                  subtitle="Toggle Switches (Issue / Receive / PR / PO / GR)"
                />

                <ToggleSwitch
                  label="Allow Issue"
                  description="Permit issuing stock from store"
                  checked={forms.store.allow_issue === 1}
                  onChange={(checked) =>
                    onChangeStore({ allow_issue: checked ? 1 : 0 })
                  }
                />

                <ToggleSwitch
                  label="Allow Receive"
                  description="Permit receiving incoming stock"
                  checked={forms.store.allow_receive === 1}
                  onChange={(checked) =>
                    onChangeStore({ allow_receive: checked ? 1 : 0 })
                  }
                />

                <ToggleSwitch
                  label="Allow PR"
                  description="Allow Purchase Requisition"
                  checked={forms.store.allow_pr === 1}
                  onChange={(checked) => onChangeStore({ allow_pr: checked ? 1 : 0 })}
                />

                <ToggleSwitch
                  label="Allow PO"
                  description="Allow Purchase Order"
                  checked={forms.store.allow_po === 1}
                  onChange={(checked) => onChangeStore({ allow_po: checked ? 1 : 0 })}
                />

                <ToggleSwitch
                  label="Allow GR"
                  description="Allow Goods Receive (GRN)"
                  checked={forms.store.allow_gr === 1}
                  onChange={(checked) => onChangeStore({ allow_gr: checked ? 1 : 0 })}
                />

                <ToggleSwitch
                  label="Active"
                  description="Available for transactions"
                  checked={forms.store.is_active === 1}
                  onChange={(checked) =>
                    onChangeStore({ is_active: checked ? 1 : 0 })
                  }
                />
              </div>
            </div>
          )}

          {activeTab === "store-privilege" && (
            <div className="space-y-5">
              {/* Section 1: HR_EMPWORKINGDEPT Identity & Assignment */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="sm:col-span-2 flex items-baseline justify-between gap-2 pb-1.5 border-b border-slate-200/75 dark:border-emerald-300/[0.1]">
                  <h3 className="text-[11px] font-bold uppercase tracking-wider text-indigo-700 dark:text-emerald-300">
                    Store Privilege Mapping
                  </h3>
                  <span className="text-[10.5px] text-slate-400 dark:text-emerald-200/50">
                    HR_EMPWORKINGDEPT · Primary Key & Assignment
                  </span>
                </div>

                <div>
                  <label className={LABEL_CLASS}>Workin Dept No (Primary Key)</label>
                  <div className="relative">
                    <KeyRound className="h-3.5 w-3.5 text-slate-400 dark:text-emerald-200/50 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      readOnly
                      disabled
                      value={
                        forms.storePrivilege.workindept_no !== null
                          ? `#${forms.storePrivilege.workindept_no}`
                          : "Auto Increment"
                      }
                      className={`${READONLY_INPUT_CLASS} pl-8 font-mono font-semibold`}
                    />
                  </div>
                </div>

                <div>
                  <label className={LABEL_CLASS}>Created At (Current Date Time)</label>
                  <div className="relative">
                    <CalendarClock className="h-3.5 w-3.5 text-slate-400 dark:text-emerald-200/50 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      readOnly
                      disabled
                      value={forms.storePrivilege.created_at}
                      className={`${READONLY_INPUT_CLASS} pl-8 font-mono tabular-nums`}
                    />
                  </div>
                </div>

                <input
                  type="hidden"
                  name="emp_no"
                  value={forms.storePrivilege.emp_no}
                />

                <div>
                  <label className={LABEL_CLASS}>Employee *</label>
                  <SearchableSelect
                    value={forms.storePrivilege.emp_no}
                    onChange={(value) => onChangeStorePrivilege({ emp_no: value })}
                    options={employeeSelectOptions}
                    placeholder="Select employee..."
                    searchPlaceholder="Search employee name, email, or ID..."
                    emptyMessage="No active employees found"
                  />
                </div>

                <div>
                  <label className={LABEL_CLASS}>Store / Department (Dept No) *</label>
                  <SearchableSelect
                    value={forms.storePrivilege.dept_no}
                    onChange={(value) => onChangeStorePrivilege({ dept_no: value })}
                    options={assignedStoreOptions}
                    placeholder="Select store / department..."
                    searchPlaceholder="Search store code, name, or type..."
                    emptyMessage="No active stores configured yet"
                    emptyActionLabel="Configure in Store Setup tab →"
                    onEmptyAction={() => onJumpToTab("store-setup")}
                  />
                </div>
              </div>

              {/* Section 2: Status */}
              <div className="grid grid-cols-1 gap-3">
                <div className="flex items-baseline justify-between gap-2 pb-1.5 border-b border-slate-200/75 dark:border-emerald-300/[0.1]">
                  <h3 className="text-[11px] font-bold uppercase tracking-wider text-indigo-700 dark:text-emerald-300">
                    Privilege Status
                  </h3>
                  <span className="text-[10.5px] text-slate-400 dark:text-emerald-200/50">
                    Toggle Switch
                  </span>
                </div>

                <ToggleSwitch
                  label="Active"
                  description="Grant employee active working privilege for the selected store"
                  checked={forms.storePrivilege.is_active === 1}
                  onChange={(checked) =>
                    onChangeStorePrivilege({ is_active: checked ? 1 : 0 })
                  }
                />
              </div>
            </div>
          )}

          {activeTab === "verify-privilege" && (
            <div className="space-y-5">
              {/* Section 1: Verifier Identity */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                <SectionHeader
                  title="Employee Verifier Identity"
                  subtitle="Authorized Department Verifier"
                />

                <div>
                  <label className={LABEL_CLASS}>Verifier No</label>
                  <div className="relative">
                    <KeyRound className="h-3.5 w-3.5 text-slate-400 dark:text-emerald-200/50 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      readOnly
                      disabled
                      value={
                        forms.verifierDept.verifier_no !== null
                          ? `#${forms.verifierDept.verifier_no}`
                          : "Auto Increment"
                      }
                      className={`${READONLY_INPUT_CLASS} pl-8 font-mono font-semibold`}
                    />
                  </div>
                </div>

                <div>
                  <label className={LABEL_CLASS}>Employee ID *</label>
                  <input
                    type="text"
                    required
                    maxLength={30}
                    placeholder="e.g. EMP-2010"
                    value={forms.verifierDept.employee_code}
                    onChange={(e) =>
                      onChangeVerifierDept({ employee_code: e.target.value })
                    }
                    className={`${INPUT_CLASS} font-mono uppercase`}
                  />
                </div>

                <div>
                  <label className={LABEL_CLASS}>Created At</label>
                  <div className="relative">
                    <CalendarClock className="h-3.5 w-3.5 text-slate-400 dark:text-emerald-200/50 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      readOnly
                      disabled
                      value={forms.verifierDept.created_at}
                      className={`${READONLY_INPUT_CLASS} pl-8 font-mono tabular-nums`}
                    />
                  </div>
                </div>

                <div className="sm:col-span-2">
                  <label className={LABEL_CLASS}>Employee Name *</label>
                  <input
                    type="text"
                    required
                    maxLength={150}
                    placeholder="e.g. Dr. Farzana Rahman"
                    value={forms.verifierDept.employee_name}
                    onChange={(e) =>
                      onChangeVerifierDept({ employee_name: e.target.value })
                    }
                    className={INPUT_CLASS}
                  />
                </div>

                <div>
                  <label className={LABEL_CLASS}>Designation</label>
                  <input
                    type="text"
                    maxLength={100}
                    placeholder="e.g. Department Head"
                    value={forms.verifierDept.designation}
                    onChange={(e) =>
                      onChangeVerifierDept({ designation: e.target.value })
                    }
                    className={INPUT_CLASS}
                  />
                </div>
              </div>

              {/* Section 2: Verification Scope */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                <SectionHeader
                  title="Verification Department & Authority"
                  subtitle="Department Scope, Tier & Limit"
                />

                <div>
                  <label className={LABEL_CLASS}>Verifier Department / Store</label>
                  <SearchableSelect
                    value={forms.verifierDept.dept_no}
                    onChange={(value) => onChangeVerifierDept({ dept_no: value })}
                    options={assignedStoreOptions}
                    placeholder="Select verifier department..."
                    searchPlaceholder="Search department/store..."
                    emptyMessage="No stores configured yet"
                    emptyActionLabel="Configure in Store Setup tab →"
                    onEmptyAction={() => onJumpToTab("store-setup")}
                  />
                </div>

                <div>
                  <label className={LABEL_CLASS}>Verification Level</label>
                  <SearchableSelect
                    value={forms.verifierDept.verification_level}
                    onChange={(value) =>
                      onChangeVerifierDept({ verification_level: value })
                    }
                    options={VERIFICATION_LEVEL_OPTIONS}
                    placeholder="Select verification level..."
                    searchPlaceholder="Search level..."
                  />
                </div>

                <div>
                  <label className={LABEL_CLASS}>Document Scope</label>
                  <SearchableSelect
                    value={forms.verifierDept.document_scope}
                    onChange={(value) => onChangeVerifierDept({ document_scope: value })}
                    options={VERIFICATION_SCOPE_OPTIONS}
                    placeholder="Select document scope..."
                    searchPlaceholder="Search scope..."
                  />
                </div>

                <div>
                  <label className={LABEL_CLASS}>Max Approval Limit</label>
                  <input
                    type="text"
                    inputMode="decimal"
                    placeholder="e.g. 50000 (blank = unlimited)"
                    value={forms.verifierDept.max_approval_limit}
                    onChange={(e) =>
                      onChangeVerifierDept({ max_approval_limit: e.target.value })
                    }
                    className={`${INPUT_CLASS} tabular-nums`}
                  />
                </div>

                <div>
                  <label className={LABEL_CLASS}>Effective From</label>
                  <input
                    type="date"
                    value={forms.verifierDept.effective_from}
                    onChange={(e) =>
                      onChangeVerifierDept({ effective_from: e.target.value })
                    }
                    className={`${INPUT_CLASS} font-mono tabular-nums`}
                  />
                </div>

                <div className="sm:col-span-2 lg:col-span-3">
                  <label className={LABEL_CLASS}>Remarks</label>
                  <textarea
                    rows={2}
                    maxLength={400}
                    placeholder="Escalation rules, delegate verifier notes, or audit guidelines..."
                    value={forms.verifierDept.remarks}
                    onChange={(e) => onChangeVerifierDept({ remarks: e.target.value })}
                    className={INPUT_CLASS}
                  />
                </div>
              </div>

              {/* Section 3: Verification Permissions & Status */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="sm:col-span-2 flex items-baseline justify-between gap-2 pb-1.5 border-b border-slate-200/75 dark:border-emerald-300/[0.1]">
                  <h3 className="text-[11px] font-bold uppercase tracking-wider text-indigo-700 dark:text-emerald-300">
                    Verification Permissions & Status
                  </h3>
                  <span className="text-[10.5px] text-slate-400 dark:text-emerald-200/50">
                    Toggle Switches
                  </span>
                </div>

                <ToggleSwitch
                  label="Can Verify Requisition"
                  description="Approve department & internal requisitions"
                  checked={forms.verifierDept.can_verify_req === 1}
                  onChange={(checked) =>
                    onChangeVerifierDept({ can_verify_req: checked ? 1 : 0 })
                  }
                />

                <ToggleSwitch
                  label="Can Approve Issue"
                  description="Authorize store issue & release orders"
                  checked={forms.verifierDept.can_approve_issue === 1}
                  onChange={(checked) =>
                    onChangeVerifierDept({ can_approve_issue: checked ? 1 : 0 })
                  }
                />

                <ToggleSwitch
                  label="Can Reject / Return"
                  description="Reject or send back pending requests"
                  checked={forms.verifierDept.can_reject === 1}
                  onChange={(checked) =>
                    onChangeVerifierDept({ can_reject: checked ? 1 : 0 })
                  }
                />

                <ToggleSwitch
                  label="Active"
                  description="Verifier assignment is active"
                  checked={forms.verifierDept.is_active === 1}
                  onChange={(checked) =>
                    onChangeVerifierDept({ is_active: checked ? 1 : 0 })
                  }
                />
              </div>
            </div>
          )}

    </FormModalDialog>
  );
}
