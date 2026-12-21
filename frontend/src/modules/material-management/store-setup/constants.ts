import { ShieldCheck, UserCheck, Warehouse } from "lucide-react";
import type { SelectOption } from "../all-setup/components/SetupFormControls";
import { formatCurrentDateTime } from "../all-setup/constants";
import type {
  EmployeeVerifierDeptFormState,
  EmployeeWorkingDeptFormState,
  StoreFormState,
  StoreSetupData,
  StoreTabDefinition,
} from "./types";

export const STORE_SETUP_TABS: StoreTabDefinition[] = [
  {
    key: "store-setup",
    label: "Store Setup",
    singular: "Store",
    description:
      "Configure central stores, sub-stores, and departments in HR_DEPTINFO including hierarchy, location, and PR/PO/GR/Issue/Receive permissions.",
    icon: Warehouse,
  },
  {
    key: "employee-working-department",
    label: "Employee Working Department",
    singular: "Working Department",
    description:
      "Assign employees to operational stores/departments, working zones, shifts, access roles, and stock handling permissions.",
    icon: UserCheck,
  },
  {
    key: "employee-verifier-department",
    label: "Employee Verifier Department",
    singular: "Verifier Department",
    description:
      "Designate authorized employee verifiers per department/store with approval levels, document scopes, and verification limits.",
    icon: ShieldCheck,
  },
];

export const EMPTY_STORE_SETUP_DATA: StoreSetupData = {
  stores: [],
  working_departments: [],
  verifier_departments: [],
};

// All values <= 20 chars to match hr_deptinfo.dept_type VARCHAR(20)
export const DEPT_TYPE_OPTIONS: SelectOption[] = [
  { value: "Central Store", code: "CSTR", label: "Central Store" },
  { value: "Main Store", code: "MAIN", label: "Main Store" },
  { value: "Sub-Store", code: "SUB", label: "Sub-Store" },
  { value: "Department Store", code: "DEPT", label: "Department Store" },
  { value: "Pharmacy Store", code: "PHRM", label: "Pharmacy Store" },
  { value: "Cold Storage", code: "COLD", label: "Cold Storage" },
  { value: "Quarantine Store", code: "QAR", label: "Quarantine Store" },
  { value: "General Dept", code: "GEN", label: "General Department" },
];

export const DEPARTMENT_OPTIONS: SelectOption[] = [
  { value: "Material Management", code: "MM", label: "Material Management" },
  { value: "Supply Chain & Logistics", code: "SCM", label: "Supply Chain & Logistics" },
  { value: "Procurement", code: "PRC", label: "Procurement" },
  { value: "Pharmacy", code: "PHR", label: "Pharmacy" },
  { value: "Quality Assurance", code: "QA", label: "Quality Assurance" },
  { value: "Operations", code: "OPS", label: "Operations" },
  { value: "Engineering & Maintenance", code: "ENG", label: "Engineering & Maintenance" },
];

export const ACCESS_ROLE_OPTIONS: SelectOption[] = [
  { value: "Store Manager", code: "MGR", label: "Store Manager" },
  { value: "Store Keeper", code: "KPR", label: "Store Keeper" },
  { value: "Stock Issuer", code: "ISS", label: "Stock Issuer" },
  { value: "Goods Receiver", code: "RCV", label: "Goods Receiver" },
  { value: "QA Inspector", code: "QAI", label: "QA Inspector" },
  { value: "Audit Viewer", code: "AUD", label: "Audit Viewer" },
];

export const SHIFT_OPTIONS: SelectOption[] = [
  { value: "General (09:00–17:00)", code: "GEN", label: "General (09:00–17:00)" },
  { value: "Morning Shift", code: "MRN", label: "Morning Shift" },
  { value: "Evening Shift", code: "EVN", label: "Evening Shift" },
  { value: "Night Shift", code: "NGT", label: "Night Shift" },
  { value: "Rotational", code: "ROT", label: "Rotational" },
];

export const VERIFICATION_LEVEL_OPTIONS: SelectOption[] = [
  { value: "Level 1 — Department Verifier", code: "L1", label: "Level 1 — Department Verifier" },
  { value: "Level 2 — Store Supervisor", code: "L2", label: "Level 2 — Store Supervisor" },
  { value: "Level 3 — Procurement Reviewer", code: "L3", label: "Level 3 — Procurement Reviewer" },
  { value: "Level 4 — Final Approver", code: "L4", label: "Level 4 — Final Approver" },
];

export const VERIFICATION_SCOPE_OPTIONS: SelectOption[] = [
  { value: "All Requisitions & Issues", code: "ALL", label: "All Requisitions & Issues" },
  { value: "Internal Requisition", code: "IRQ", label: "Internal Requisition" },
  { value: "Purchase Requisition (PR)", code: "PR", label: "Purchase Requisition (PR)" },
  { value: "Goods Receive (GRN)", code: "GRN", label: "Goods Receive (GRN)" },
  { value: "Stock Audit & Reconciliation", code: "AUD", label: "Stock Audit & Reconciliation" },
  { value: "Return Verification", code: "RET", label: "Return Verification" },
];

export function createInitialStoreForm(): StoreFormState {
  return {
    dept_no: null,
    ud_dept_no: "",
    dept_name: "",
    parent_dept_no: "",
    effective_date: new Date().toISOString().slice(0, 10),
    dept_type: "Main Store",
    dept_location: "",
    dept_manager: "",
    dept_phone_no: "",
    allow_issue: 1,
    allow_receive: 1,
    allow_pr: 1,
    allow_po: 1,
    allow_gr: 1,
    description: "",
    is_active: 1,
    created_at: formatCurrentDateTime(),
  };
}

export function createInitialWorkingDeptForm(): EmployeeWorkingDeptFormState {
  return {
    working_dept_no: null,
    employee_code: "",
    employee_name: "",
    designation: "",
    department: "",
    dept_no: "",
    working_zone: "",
    access_role: "Store Keeper",
    shift_name: "General (09:00–17:00)",
    effective_from: new Date().toISOString().slice(0, 10),
    remarks: "",
    is_primary_dept: 1,
    can_receive: 1,
    can_issue: 1,
    is_active: 1,
    created_at: formatCurrentDateTime(),
  };
}

export function createInitialVerifierDeptForm(): EmployeeVerifierDeptFormState {
  return {
    verifier_no: null,
    employee_code: "",
    employee_name: "",
    designation: "",
    dept_no: "",
    verification_level: "Level 1 — Department Verifier",
    document_scope: "All Requisitions & Issues",
    max_approval_limit: "",
    effective_from: new Date().toISOString().slice(0, 10),
    remarks: "",
    can_verify_req: 1,
    can_approve_issue: 1,
    can_reject: 1,
    is_active: 1,
    created_at: formatCurrentDateTime(),
  };
}
