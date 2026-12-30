"use client";

import React from "react";
import dynamic from "next/dynamic";
import type { ErpScreenCategory } from "@/modules/shared/types";

function ScreenLoadingFallback() {
  return (
    <div className="flex-1 flex items-center justify-center p-10">
      <div className="flex items-center gap-2.5 text-xs font-medium text-slate-500 dark:text-emerald-200/70">
        <div className="h-4 w-4 rounded-full border-2 border-indigo-600 dark:border-emerald-400 border-t-transparent animate-spin" />
        Loading workspace...
      </div>
    </div>
  );
}

const OrgBranchScopeWorkspace = dynamic(
  () => import("./components/OrgBranchScopeWorkspace").then((m) => m.OrgBranchScopeWorkspace),
  { loading: () => <ScreenLoadingFallback /> }
);
const RolesSodWorkspace = dynamic(
  () => import("./components/RolesSodWorkspace").then((m) => m.RolesSodWorkspace),
  { loading: () => <ScreenLoadingFallback /> }
);
const PermissionMatrixWorkspace = dynamic(
  () => import("./components/PermissionMatrixWorkspace").then((m) => m.PermissionMatrixWorkspace),
  { loading: () => <ScreenLoadingFallback /> }
);
const MenuAccessWorkspace = dynamic(
  () => import("./components/MenuAccessWorkspace").then((m) => m.MenuAccessWorkspace),
  { loading: () => <ScreenLoadingFallback /> }
);
const SecurityPolicyWorkspace = dynamic(
  () => import("./components/SecurityPolicyWorkspace").then((m) => m.SecurityPolicyWorkspace),
  { loading: () => <ScreenLoadingFallback /> }
);
const UsersWorkspace = dynamic(
  () => import("./components/UsersWorkspace").then((m) => m.UsersWorkspace),
  { loading: () => <ScreenLoadingFallback /> }
);
const SessionsDevicesWorkspace = dynamic(
  () => import("./components/SessionsDevicesWorkspace").then((m) => m.SessionsDevicesWorkspace),
  { loading: () => <ScreenLoadingFallback /> }
);
const AccessRequestsWorkspace = dynamic(
  () => import("./components/AccessRequestsWorkspace").then((m) => m.AccessRequestsWorkspace),
  { loading: () => <ScreenLoadingFallback /> }
);
const AuditSecurityWorkspace = dynamic(
  () => import("./components/AuditSecurityWorkspace").then((m) => m.AuditSecurityWorkspace),
  { loading: () => <ScreenLoadingFallback /> }
);
const ComplianceReportsWorkspace = dynamic(
  () => import("./components/ComplianceReportsWorkspace").then((m) => m.ComplianceReportsWorkspace),
  { loading: () => <ScreenLoadingFallback /> }
);

export default function UserAccessControlScreen({
  category,
  slug,
}: {
  category: ErpScreenCategory;
  slug: string;
}) {
  if (category === "setup") {
    switch (slug) {
      case "org-branch-scope":
        return <OrgBranchScopeWorkspace />;
      case "roles":
        return <RolesSodWorkspace />;
      case "permission-matrix":
        return <PermissionMatrixWorkspace />;
      case "menu-access":
        return <MenuAccessWorkspace />;
      case "security-policy":
        return <SecurityPolicyWorkspace />;
    }
  }

  if (category === "transaction") {
    switch (slug) {
      case "users":
        return <UsersWorkspace />;
      case "sessions-devices":
        return <SessionsDevicesWorkspace />;
      case "access-requests":
        return <AccessRequestsWorkspace />;
    }
  }

  if (category === "reports") {
    switch (slug) {
      case "audit-security":
        return <AuditSecurityWorkspace />;
      case "compliance-reports":
        return <ComplianceReportsWorkspace />;
    }
  }

  return null;
}
