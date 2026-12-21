import { exportCsvFile } from "@/lib/format";
import type { StoreRecord, StoreSetupData, StoreSetupTabKey } from "./types";

export function exportStoresCsv(stores: StoreRecord[], suffix = "all"): void {
  const dateStamp = new Date().toISOString().slice(0, 10);
  exportCsvFile(
    `novaerp-hr-deptinfo-stores-${suffix}-${dateStamp}.csv`,
    [
      "Dept No",
      "UD Dept No",
      "Dept Name",
      "Dept Type",
      "Parent Dept",
      "Effective Date",
      "Location",
      "Manager",
      "Phone No",
      "Allow Issue",
      "Allow Receive",
      "Allow PR",
      "Allow PO",
      "Allow GR",
      "Description",
      "Status",
      "Created At",
    ],
    stores.map((r) => [
      r.dept_no,
      r.ud_dept_no || "",
      r.dept_name,
      r.dept_type || "",
      r.parent_dept_name || "Top-Level",
      r.effective_date || "",
      r.dept_location || "",
      r.dept_manager || "",
      r.dept_phone_no || "",
      r.allow_issue === 1 ? "Yes" : "No",
      r.allow_receive === 1 ? "Yes" : "No",
      r.allow_pr === 1 ? "Yes" : "No",
      r.allow_po === 1 ? "Yes" : "No",
      r.allow_gr === 1 ? "Yes" : "No",
      r.description || "",
      r.is_active === 1 ? "Active" : "Inactive",
      r.created_at || "",
    ])
  );
}

export function exportStoreSetupTabCsv(
  activeTab: StoreSetupTabKey,
  filtered: StoreSetupData
): void {
  const dateStamp = new Date().toISOString().slice(0, 10);

  if (activeTab === "store-setup") {
    exportStoresCsv(filtered.stores, "all");
    return;
  }

  if (activeTab === "employee-working-department") {
    exportCsvFile(
      `novaerp-mm-employee-working-department-${dateStamp}.csv`,
      [
        "Assignment No",
        "Employee ID",
        "Employee Name",
        "Designation",
        "Department",
        "Assigned Store / Dept",
        "Working Zone",
        "Access Role",
        "Shift",
        "Effective From",
        "Primary Dept",
        "Can Receive",
        "Can Issue",
        "Status",
        "Created At",
      ],
      filtered.working_departments.map((r) => [
        r.working_dept_no,
        r.employee_code,
        r.employee_name,
        r.designation || "",
        r.department || "",
        r.ud_dept_no ? `${r.ud_dept_no} - ${r.dept_name}` : r.dept_name || "",
        r.working_zone,
        r.access_role,
        r.shift_name || "",
        r.effective_from || "",
        r.is_primary_dept === 1 ? "Yes" : "No",
        r.can_receive === 1 ? "Yes" : "No",
        r.can_issue === 1 ? "Yes" : "No",
        r.is_active === 1 ? "Active" : "Inactive",
        r.created_at,
      ])
    );
    return;
  }

  exportCsvFile(
    `novaerp-mm-employee-verifier-department-${dateStamp}.csv`,
    [
      "Verifier No",
      "Employee ID",
      "Employee Name",
      "Designation",
      "Verifier Department / Store",
      "Verification Level",
      "Document Scope",
      "Max Approval Limit",
      "Effective From",
      "Can Verify Req",
      "Can Approve Issue",
      "Can Reject",
      "Status",
      "Created At",
    ],
    filtered.verifier_departments.map((r) => [
      r.verifier_no,
      r.employee_code,
      r.employee_name,
      r.designation || "",
      r.ud_dept_no ? `${r.ud_dept_no} - ${r.dept_name}` : r.dept_name || "",
      r.verification_level,
      r.document_scope,
      r.max_approval_limit ?? "",
      r.effective_from || "",
      r.can_verify_req === 1 ? "Yes" : "No",
      r.can_approve_issue === 1 ? "Yes" : "No",
      r.can_reject === 1 ? "Yes" : "No",
      r.is_active === 1 ? "Active" : "Inactive",
      r.created_at,
    ])
  );
}
