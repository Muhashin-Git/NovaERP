import type React from "react";

export type StoreSetupTabKey =
  | "store-setup"
  | "employee-working-department"
  | "employee-verifier-department";
export type StoreStatusFilter = "ALL" | "ACTIVE" | "INACTIVE";

export interface StoreRecord {
  dept_no: number;
  ud_dept_no: string | null;
  dept_name: string;
  parent_dept_no: number | null;
  parent_ud_dept_no?: string | null;
  parent_dept_name?: string | null;
  effective_date: string | null;
  dept_type: string | null;
  dept_location: string | null;
  dept_manager: string | null;
  dept_phone_no: string | null;
  allow_issue: number;
  allow_receive: number;
  allow_pr: number;
  allow_po: number;
  allow_gr: number;
  description: string | null;
  is_active: number;
  created_by?: number | null;
  created_at?: string | null;
  updated_by?: number | null;
  update_at?: string | null;
  company_no?: number;
}

export interface EmployeeWorkingDeptRecord {
  working_dept_no: number;
  employee_code: string;
  employee_name: string;
  designation: string | null;
  department: string | null;
  dept_no: number | null;
  ud_dept_no: string | null;
  dept_name: string | null;
  working_zone: string;
  access_role: string;
  shift_name: string | null;
  effective_from: string | null;
  remarks: string | null;
  is_primary_dept: number;
  can_receive: number;
  can_issue: number;
  is_active: number;
  created_at: string;
}

export interface EmployeeVerifierDeptRecord {
  verifier_no: number;
  employee_code: string;
  employee_name: string;
  designation: string | null;
  dept_no: number | null;
  ud_dept_no: string | null;
  dept_name: string | null;
  verification_level: string;
  document_scope: string;
  max_approval_limit: number | null;
  effective_from: string | null;
  remarks: string | null;
  can_verify_req: number;
  can_approve_issue: number;
  can_reject: number;
  is_active: number;
  created_at: string;
}

export interface StoreSetupData {
  stores: StoreRecord[];
  working_departments: EmployeeWorkingDeptRecord[];
  verifier_departments: EmployeeVerifierDeptRecord[];
}

export interface StoreFormState {
  dept_no: number | null;
  ud_dept_no: string;
  dept_name: string;
  parent_dept_no: string;
  effective_date: string;
  dept_type: string;
  dept_location: string;
  dept_manager: string;
  dept_phone_no: string;
  allow_issue: number;
  allow_receive: number;
  allow_pr: number;
  allow_po: number;
  allow_gr: number;
  description: string;
  is_active: number;
  created_at: string;
}

export interface EmployeeWorkingDeptFormState {
  working_dept_no: number | null;
  employee_code: string;
  employee_name: string;
  designation: string;
  department: string;
  dept_no: string;
  working_zone: string;
  access_role: string;
  shift_name: string;
  effective_from: string;
  remarks: string;
  is_primary_dept: number;
  can_receive: number;
  can_issue: number;
  is_active: number;
  created_at: string;
}

export interface EmployeeVerifierDeptFormState {
  verifier_no: number | null;
  employee_code: string;
  employee_name: string;
  designation: string;
  dept_no: string;
  verification_level: string;
  document_scope: string;
  max_approval_limit: string;
  effective_from: string;
  remarks: string;
  can_verify_req: number;
  can_approve_issue: number;
  can_reject: number;
  is_active: number;
  created_at: string;
}

export interface StoreSetupForms {
  store: StoreFormState;
  workingDept: EmployeeWorkingDeptFormState;
  verifierDept: EmployeeVerifierDeptFormState;
}

export type StoreEditingTarget =
  | { tab: "store-setup"; record: StoreRecord }
  | { tab: "employee-working-department"; record: EmployeeWorkingDeptRecord }
  | { tab: "employee-verifier-department"; record: EmployeeVerifierDeptRecord };

export interface StoreDeleteTarget {
  tab: StoreSetupTabKey;
  id: number;
  label: string;
}

export interface StoreTabDefinition {
  key: StoreSetupTabKey;
  label: string;
  singular: string;
  description: string;
  icon: React.ComponentType<{ className?: string }>;
}
