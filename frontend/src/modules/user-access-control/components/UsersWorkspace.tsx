"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Activity,
  Building2,
  Camera,
  Check,
  Download,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  Lock,
  LogOut,
  Pencil,
  Plus,
  Save,
  Search,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  Unlock,
  UserCheck,
  UserX,
  X,
} from "lucide-react";
import { FormModalDialog } from "@/components/ui/ModalDialog";
import { ModalPortal } from "@/components/ui/ModalPortal";
import { UserAvatar } from "@/components/ui/UserAvatar";
import { getStoredUser, updateStoredUser } from "@/lib/api";
import { exportCsvFile } from "@/lib/format";
import { INPUT_CLASS, LABEL_CLASS, ToggleSwitch } from "@/modules/shared/setup";
import { useAccess, useScreenActions } from "@/providers/AccessProvider";
import { useToast } from "@/providers/ToastProvider";
import { uacApi } from "../api";
import type { DirectoryUser, KpiCard, UacLookups, UserAccessDetail } from "../types";
import { ToneBadge, UacShell } from "./UacShell";

export function UsersWorkspace() {
  const { toast } = useToast();
  const { refreshAccess } = useAccess();
  const { canAdd, canEdit, canExport } = useScreenActions("uac.users");

  const [users, setUsers] = useState<DirectoryUser[]>([]);
  const [kpis, setKpis] = useState<KpiCard[]>([]);
  const [lookups, setLookups] = useState<UacLookups>({
    users: [],
    roles: [],
    departments: [],
    perm_codes: [],
  });
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<"ALL" | "ACTIVE" | "LOCKED" | "SUSPENDED" | "INACTIVE">("ALL");

  // Create / Edit User Modal
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<DirectoryUser | null>(null);
  const [fullName, setFullName] = useState("");
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [employeeCode, setEmployeeCode] = useState("");
  const [jobTitle, setJobTitle] = useState("");
  const [departmentNo, setDepartmentNo] = useState<string>("");
  const [branchCode, setBranchCode] = useState("HQ");
  const [branchName, setBranchName] = useState("Headquarters");
  const [accountExpiresAt, setAccountExpiresAt] = useState("");
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [password, setPassword] = useState("");
  const [showInitialPassword, setShowInitialPassword] = useState(false);
  const [mustChange, setMustChange] = useState(true);
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const avatarInputRef = useRef<HTMLInputElement | null>(null);

  // Password Reset Modal
  const [resetTarget, setResetTarget] = useState<DirectoryUser | null>(null);
  const [resetPwd, setResetPwd] = useState("");
  const [showResetPassword, setShowResetPassword] = useState(false);
  const [resetMustChange, setResetMustChange] = useState(true);
  const [resetError, setResetError] = useState<string | null>(null);

  // Integrated User Security Drawer (Roles, Scopes, Effective Permissions & Activity)
  const [drawerUser, setDrawerUser] = useState<DirectoryUser | null>(null);
  const [drawerTab, setDrawerTab] = useState<"access" | "activity">("access");
  const [accessDetail, setAccessDetail] = useState<UserAccessDetail | null>(null);
  const [activityData, setActivityData] = useState<{
    logins: Array<Record<string, unknown>>;
    audits: Array<Record<string, unknown>>;
  } | null>(null);
  const [roleNos, setRoleNos] = useState<number[]>([]);
  const [deptNos, setDeptNos] = useState<number[]>([]);
  const [accessDirty, setAccessDirty] = useState(false);
  const [savingAccess, setSavingAccess] = useState(false);
  const [drawerLoading, setDrawerLoading] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [res, lkp] = await Promise.all([uacApi.listUsers(), uacApi.lookups()]);
      setUsers(res.items);
      setKpis(res.kpis);
      setLookups(lkp);
    } catch (err) {
      toast({
        title: "Unable to load users",
        description: err instanceof Error ? err.message : "Try again.",
        variant: "error",
      });
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    void load();
  }, [load]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return users.filter((u) => {
      if (statusFilter !== "ALL" && u.account_status !== statusFilter) return false;
      if (!q) return true;
      return (
        u.full_name.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q) ||
        (u.username || "").toLowerCase().includes(q) ||
        (u.employee_code || "").toLowerCase().includes(q) ||
        (u.department_name || "").toLowerCase().includes(q) ||
        u.roles.some((r) => r.role_name.toLowerCase().includes(q))
      );
    });
  }, [users, query, statusFilter]);

  const openCreate = () => {
    setEditing(null);
    setFullName("");
    setUsername("");
    setEmail("");
    setPhone("");
    setEmployeeCode("");
    setJobTitle("");
    setDepartmentNo("");
    setBranchCode("HQ");
    setBranchName("Headquarters");
    setAccountExpiresAt("");
    setAvatarUrl(null);
    setPassword("");
    setShowInitialPassword(false);
    setMustChange(true);
    setFormError(null);
    setModalOpen(true);
  };

  const openEdit = (u: DirectoryUser) => {
    setEditing(u);
    setFullName(u.full_name);
    setUsername(u.username || "");
    setEmail(u.email);
    setPhone(u.phone || "");
    setEmployeeCode(u.employee_code || "");
    setJobTitle(u.job_title || "");
    setDepartmentNo(u.department_no ? String(u.department_no) : "");
    setAccountExpiresAt(u.account_expires_at ? u.account_expires_at.slice(0, 10) : "");
    setAvatarUrl(u.avatar_url || null);
    setPassword("");
    setShowInitialPassword(false);
    setFormError(null);
    setModalOpen(true);
  };

  const openSecurityDrawer = async (u: DirectoryUser, initialTab: "access" | "activity" = "access") => {
    setDrawerUser(u);
    setDrawerTab(initialTab);
    setDrawerLoading(true);
    setAccessDetail(null);
    setActivityData(null);
    try {
      const [detail, activity] = await Promise.all([
        uacApi.getUserAccess(u.user_no),
        uacApi.getUserActivity(u.user_no),
      ]);
      setAccessDetail(detail);
      setRoleNos(detail.direct_role_nos);
      setDeptNos(detail.dept_nos);
      setAccessDirty(false);
      setActivityData({ logins: activity.logins, audits: activity.audits });
    } catch (err) {
      toast({
        title: "Unable to load user access profile",
        description: err instanceof Error ? err.message : "Try again.",
        variant: "error",
      });
    } finally {
      setDrawerLoading(false);
    }
  };

  const handleAvatarChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      setFormError("Please select a PNG, JPG, WEBP, or GIF image file.");
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setFormError("User image must be 5 MB or smaller.");
      return;
    }
    setUploadingAvatar(true);
    setFormError(null);
    try {
      const res = await uacApi.uploadUserAvatar(file);
      const uploadedUrl = typeof res.data?.avatar_url === "string" ? res.data.avatar_url : null;
      setAvatarUrl(uploadedUrl);
      toast({ title: "Profile photo uploaded", variant: "success" });
    } catch (err) {
      setFormError(err instanceof Error ? err.message : "Failed to upload user image.");
    } finally {
      setUploadingAvatar(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setFormError(null);
    try {
      const expiryIso = accountExpiresAt ? `${accountExpiresAt}T23:59:59` : null;
      if (editing) {
        await uacApi.updateUser(editing.user_no, {
          full_name: fullName,
          username: username.trim() || undefined,
          email,
          phone: phone || null,
          employee_code: employeeCode.trim() || null,
          job_title: jobTitle.trim() || null,
          department_no: departmentNo ? Number(departmentNo) : null,
          account_expires_at: expiryIso,
          avatar_url: avatarUrl,
        });
        const currentUser = getStoredUser<{ user_no?: number }>();
        if (currentUser?.user_no === editing.user_no) {
          updateStoredUser({
            full_name: fullName.trim(),
            email: email.trim().toLowerCase(),
            avatar_url: avatarUrl,
          });
        }
        toast({ title: "User profile updated", variant: "success" });
      } else {
        await uacApi.createUser({
          full_name: fullName,
          username: username.trim() || undefined,
          email,
          phone: phone || null,
          employee_code: employeeCode.trim() || null,
          job_title: jobTitle.trim() || null,
          department_no: departmentNo ? Number(departmentNo) : null,
          branch_code: branchCode.trim().toUpperCase() || "HQ",
          branch_name: branchName.trim() || "Headquarters",
          account_expires_at: expiryIso,
          avatar_url: avatarUrl,
          password,
          must_change_password: mustChange,
        });
        toast({ title: "User account created", description: `Registered ${email}`, variant: "success" });
      }
      setModalOpen(false);
      await load();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : "Failed to save user.");
    } finally {
      setSaving(false);
    }
  };

  const handleStatus = async (u: DirectoryUser, action: "ACTIVATE" | "DEACTIVATE" | "SUSPEND" | "LOCK" | "UNLOCK") => {
    try {
      const res = await uacApi.changeUserStatus(u.user_no, action);
      toast({ title: res.message, variant: "success" });
      await load();
    } catch (err) {
      toast({ title: "Status update failed", description: err instanceof Error ? err.message : "", variant: "error" });
    }
  };

  const handleForceLogout = async (u: DirectoryUser) => {
    try {
      const res = await uacApi.revokeUserSessions(u.user_no);
      toast({ title: res.message, variant: "info" });
    } catch (err) {
      toast({ title: "Session revocation failed", description: err instanceof Error ? err.message : "", variant: "error" });
    }
  };

  const handleResetSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!resetTarget) return;
    setSaving(true);
    setResetError(null);
    try {
      const res = await uacApi.resetUserPassword(resetTarget.user_no, resetPwd, resetMustChange);
      toast({ title: res.message, variant: "success" });
      setResetTarget(null);
      setResetPwd("");
      await load();
    } catch (err) {
      setResetError(err instanceof Error ? err.message : "Password does not meet policy.");
    } finally {
      setSaving(false);
    }
  };

  const handleSaveAccess = async () => {
    if (!drawerUser) return;
    setSavingAccess(true);
    try {
      const updated = await uacApi.saveUserAccess(drawerUser.user_no, {
        role_nos: roleNos,
        dept_nos: deptNos,
      });
      setAccessDetail(updated);
      setRoleNos(updated.direct_role_nos);
      setDeptNos(updated.dept_nos);
      setAccessDirty(false);
      await refreshAccess();
      await load();
      toast({
        title: "User roles & scopes updated",
        description:
          updated.sod_conflicts.length > 0
            ? `Saved with ${updated.sod_conflicts.length} SoD warning(s) logged.`
            : "Effective permissions recalculated immediately.",
        variant: updated.sod_conflicts.length > 0 ? "info" : "success",
      });
    } catch (err) {
      toast({
        title: "Assignment blocked",
        description: err instanceof Error ? err.message : "Could not save access.",
        variant: "error",
      });
    } finally {
      setSavingAccess(false);
    }
  };

  const exportCsv = () => {
    exportCsvFile(
      `novaerp-users-${new Date().toISOString().slice(0, 10)}.csv`,
      ["User ID", "Full Name", "Username", "Email", "Department", "Roles", "TOTP MFA", "Status", "Last Login"],
      filtered.map((u) => [
        u.user_no,
        u.full_name,
        u.username || "",
        u.email,
        u.department_name || "",
        u.roles.map((r) => r.role_name).join("; "),
        u.totp_enabled ? "ENABLED" : "EMAIL_OTP",
        u.account_status,
        u.last_login_at || "Never",
      ])
    );
    toast({ title: "Users exported to CSV", variant: "success" });
  };

  return (
    <UacShell
      category="transaction"
      slug="users"
      kpis={kpis}
      onRefresh={() => void load()}
      refreshing={loading}
      actions={
        <>
          {canExport && (
            <button
              type="button"
              onClick={exportCsv}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200/90 dark:border-emerald-300/[0.15] bg-white/95 dark:bg-emerald-300/[0.06] px-3 py-2 text-xs font-semibold text-slate-700 dark:text-emerald-100"
            >
              <Download className="h-3.5 w-3.5" />
              Export
            </button>
          )}
          {canAdd && (
            <button
              type="button"
              onClick={openCreate}
              className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-b from-indigo-600 to-indigo-700 hover:from-indigo-500 hover:to-indigo-600 dark:from-emerald-500 dark:to-[#006A4E] px-3.5 py-2 text-xs font-semibold text-white shadow-luminous dark:shadow-luminous-emerald transition"
            >
              <Plus className="h-3.5 w-3.5" />
              New User
            </button>
          )}
        </>
      }
    >
      <section className="surface-card rounded-2xl overflow-hidden flex flex-col">
        <div className="px-5 py-3.5 border-b border-slate-200/75 dark:border-emerald-300/[0.09] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-1.5 flex-wrap">
            {(["ALL", "ACTIVE", "LOCKED", "SUSPENDED", "INACTIVE"] as const).map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setStatusFilter(st)}
                className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold transition ${
                  statusFilter === st
                    ? "bg-indigo-600 dark:bg-emerald-500/25 text-white dark:text-emerald-100 border border-indigo-600 dark:border-emerald-400/40"
                    : "surface-subtle text-slate-500 dark:text-emerald-200/65"
                }`}
              >
                {st}
              </button>
            ))}
          </div>

          <div className="relative sm:w-72">
            <Search className="h-3.5 w-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search name, username, email, role..."
              className="w-full rounded-xl border border-slate-200/85 dark:border-emerald-300/[0.12] bg-slate-50/80 dark:bg-emerald-300/[0.04] pl-8 pr-3 py-1.5 text-xs text-slate-900 dark:text-emerald-50 focus:outline-none"
            />
          </div>
        </div>

        <div className="overflow-x-auto">
          {loading ? (
            <div className="p-5 space-y-2.5">
              {[1, 2, 3].map((i) => (
                <div key={i} className="h-14 rounded-xl skeleton-shimmer" />
              ))}
            </div>
          ) : (
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50/85 dark:bg-emerald-300/[0.035] border-b border-slate-200/65 dark:border-emerald-300/[0.08] text-[10.5px] font-semibold uppercase tracking-wider text-slate-500 dark:text-emerald-200/60">
                <tr>
                  <th className="px-4 py-3">Identity</th>
                  <th className="px-4 py-3">Department / Title</th>
                  <th className="px-4 py-3">Assigned Roles</th>
                  <th className="px-4 py-3">MFA</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Last Login</th>
                  <th className="px-4 py-3 text-right">Controls</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-emerald-300/[0.07]">
                {filtered.map((u) => (
                  <tr key={u.user_no} className="hover:bg-slate-50/75 dark:hover:bg-emerald-300/[0.03] transition-colors">
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2.5">
                        <UserAvatar src={u.avatar_url} name={u.full_name} size="sm" shape="rounded" />
                        <div className="min-w-0">
                          <div className="font-semibold text-slate-900 dark:text-emerald-50 truncate">
                            {u.full_name}
                            {u.username && (
                              <span className="ml-1.5 font-mono text-[10px] text-slate-400">@{u.username}</span>
                            )}
                          </div>
                          <div className="text-[11px] text-slate-400 dark:text-emerald-200/55 truncate">
                            {u.email}
                            {u.employee_code ? ` · ${u.employee_code}` : ""}
                          </div>
                        </div>
                      </div>
                    </td>

                    <td className="px-4 py-3">
                      <div className="text-slate-700 dark:text-emerald-100/90 font-medium">
                        {u.department_name || "All Departments"}
                      </div>
                      <div className="text-[10.5px] text-slate-400">{u.job_title || "—"}</div>
                    </td>

                    <td className="px-4 py-3">
                      <div className="flex flex-wrap gap-1 max-w-[220px]">
                        {u.roles.length === 0 ? (
                          <span className="text-[11px] italic text-slate-400">No role assigned</span>
                        ) : (
                          u.roles.map((r) => (
                            <span
                              key={r.user_role_no}
                              className={`rounded-md border px-2 py-0.5 text-[10px] font-semibold ${
                                r.granted_via === "JIT"
                                  ? "bg-amber-50 dark:bg-amber-500/15 border-amber-200 dark:border-amber-400/30 text-amber-700 dark:text-amber-200"
                                  : "bg-indigo-50 dark:bg-emerald-500/15 border-indigo-200/75 dark:border-emerald-400/25 text-indigo-700 dark:text-emerald-200"
                              }`}
                            >
                              {r.role_name}
                              {r.granted_via === "JIT" ? " · JIT" : ""}
                            </span>
                          ))
                        )}
                      </div>
                    </td>

                    <td className="px-4 py-3">
                      <ToneBadge value={u.totp_enabled ? "TOTP_ACTIVE" : "EMAIL_OTP"} />
                    </td>

                    <td className="px-4 py-3">
                      <ToneBadge value={u.account_status} />
                      {u.account_expires_at && (
                        <div className="text-[10px] font-mono text-slate-400 mt-0.5">
                          Exp: {u.account_expires_at.slice(0, 10)}
                        </div>
                      )}
                    </td>

                    <td className="px-4 py-3 font-mono text-[11px] text-slate-500 dark:text-emerald-200/60 whitespace-nowrap">
                      {u.last_login_at ? u.last_login_at.slice(0, 16).replace("T", " ") : "Never"}
                    </td>

                    <td className="px-4 py-3 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => void openSecurityDrawer(u, "access")}
                          title="Assign roles, scopes & inspect activity"
                          className="rounded-lg border border-indigo-200/80 dark:border-emerald-400/30 bg-indigo-50/75 dark:bg-emerald-500/15 px-2.5 py-1 text-[10.5px] font-semibold text-indigo-700 dark:text-emerald-200 hover:bg-indigo-100 dark:hover:bg-emerald-500/25 transition"
                        >
                          Roles &amp; Access
                        </button>
                        <button
                          type="button"
                          onClick={() => void openSecurityDrawer(u, "activity")}
                          title="View user login & audit history"
                          className="h-7 w-7 rounded-lg inline-flex items-center justify-center text-slate-400 hover:text-sky-600 hover:bg-sky-50 dark:hover:bg-sky-500/15 transition"
                        >
                          <Activity className="h-3.5 w-3.5" />
                        </button>
                        {canEdit && (
                          <>
                            <button
                              type="button"
                              onClick={() => {
                                setResetTarget(u);
                                setResetPwd("");
                                setShowResetPassword(false);
                                setResetError(null);
                              }}
                              title="Reset password"
                              className="h-7 w-7 rounded-lg inline-flex items-center justify-center text-slate-400 hover:text-amber-600 hover:bg-amber-50 dark:hover:bg-amber-500/15 transition"
                            >
                              <KeyRound className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => void handleForceLogout(u)}
                              title="Force logout all active sessions"
                              className="h-7 w-7 rounded-lg inline-flex items-center justify-center text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-500/15 transition"
                            >
                              <LogOut className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => openEdit(u)}
                              title="Edit profile"
                              className="h-7 w-7 rounded-lg inline-flex items-center justify-center text-slate-400 hover:text-indigo-600 hover:bg-indigo-50 dark:hover:bg-emerald-500/15 transition"
                            >
                              <Pencil className="h-3.5 w-3.5" />
                            </button>
                            {u.account_status === "ACTIVE" ? (
                              <>
                                <button
                                  type="button"
                                  onClick={() => void handleStatus(u, "LOCK")}
                                  title="Lock account"
                                  className="h-7 w-7 rounded-lg inline-flex items-center justify-center text-slate-400 hover:text-amber-600 hover:bg-amber-50 dark:hover:bg-amber-500/15 transition"
                                >
                                  <Lock className="h-3.5 w-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => void handleStatus(u, "SUSPEND")}
                                  title="Suspend account"
                                  className="h-7 w-7 rounded-lg inline-flex items-center justify-center text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-500/15 transition"
                                >
                                  <UserX className="h-3.5 w-3.5" />
                                </button>
                              </>
                            ) : (
                              <button
                                type="button"
                                onClick={() =>
                                  void handleStatus(u, u.account_status === "LOCKED" ? "UNLOCK" : "ACTIVATE")
                                }
                                title="Reactivate / Unlock"
                                className="h-7 w-7 rounded-lg inline-flex items-center justify-center text-emerald-600 hover:bg-emerald-50 dark:hover:bg-emerald-500/15 transition"
                              >
                                {u.account_status === "LOCKED" ? (
                                  <Unlock className="h-3.5 w-3.5" />
                                ) : (
                                  <UserCheck className="h-3.5 w-3.5" />
                                )}
                              </button>
                            )}
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </section>

      {/* Create / Edit User Modal */}
      <FormModalDialog
        open={modalOpen}
        title={editing ? "Edit User Profile" : "Create Enterprise User"}
        isEditing={Boolean(editing)}
        moduleLabel="User & Security Control"
        tabLabel="Users & Accounts"
        tableBadge="app_users · sec_user"
        icon={ShieldCheck}
        size="lg"
        isSaving={saving}
        submitLabel={editing ? "Save Changes" : "Create User"}
        formError={formError}
        onClose={() => setModalOpen(false)}
        onSubmit={handleSubmit}
      >
        <div className="space-y-4">
          <div className="flex items-center gap-4 rounded-2xl border border-slate-200/80 dark:border-emerald-300/[0.12] bg-slate-50/75 dark:bg-emerald-300/[0.03] p-3.5">
            <UserAvatar
              src={avatarUrl}
              name={fullName || editing?.full_name || "New User"}
              size="xl"
              shape="circle"
              className="ring-2 ring-white dark:ring-emerald-400/25 shadow-sm"
            />
            <div className="flex-1 min-w-0">
              <div className="text-xs font-semibold text-slate-900 dark:text-emerald-50">Profile Photo</div>
              <p className="text-[11px] text-slate-500 dark:text-emerald-200/60 mt-0.5">
                PNG, JPG, WEBP or GIF up to 5 MB.
              </p>
              <div className="mt-2 flex flex-wrap items-center gap-2">
                <input
                  ref={avatarInputRef}
                  type="file"
                  accept="image/png,image/jpeg,image/webp,image/gif"
                  onChange={handleAvatarChange}
                  className="hidden"
                />
                <button
                  type="button"
                  disabled={uploadingAvatar}
                  onClick={() => avatarInputRef.current?.click()}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-indigo-200/85 dark:border-emerald-400/35 bg-white dark:bg-emerald-500/15 px-3 py-1.5 text-[11px] font-semibold text-indigo-700 dark:text-emerald-200"
                >
                  {uploadingAvatar ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Camera className="h-3.5 w-3.5" />}
                  {uploadingAvatar ? "Uploading..." : avatarUrl ? "Change Photo" : "Upload Photo"}
                </button>
                {avatarUrl && (
                  <button
                    type="button"
                    onClick={() => setAvatarUrl(null)}
                    className="inline-flex items-center gap-1 rounded-xl border border-rose-200 dark:border-rose-400/30 bg-rose-50/80 dark:bg-rose-500/10 px-2.5 py-1.5 text-[11px] font-semibold text-rose-700 dark:text-rose-200"
                  >
                    <Trash2 className="h-3 w-3" />
                    Remove
                  </button>
                )}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className={LABEL_CLASS}>Full Name *</label>
              <input value={fullName} onChange={(e) => setFullName(e.target.value)} required className={INPUT_CLASS} />
            </div>
            <div>
              <label className={LABEL_CLASS}>Username (optional, auto-derived)</label>
              <input
                value={username}
                onChange={(e) => setUsername(e.target.value.toLowerCase())}
                placeholder="jdoe"
                className={`${INPUT_CLASS} font-mono`}
              />
            </div>
            <div>
              <label className={LABEL_CLASS}>Work Email *</label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                className={INPUT_CLASS}
              />
            </div>
            <div>
              <label className={LABEL_CLASS}>Phone</label>
              <input value={phone} onChange={(e) => setPhone(e.target.value)} className={INPUT_CLASS} />
            </div>
            <div>
              <label className={LABEL_CLASS}>Employee Code</label>
              <input
                value={employeeCode}
                onChange={(e) => setEmployeeCode(e.target.value)}
                placeholder="EMP-1001"
                className={`${INPUT_CLASS} font-mono`}
              />
            </div>
            <div>
              <label className={LABEL_CLASS}>Job Title</label>
              <input
                value={jobTitle}
                onChange={(e) => setJobTitle(e.target.value)}
                placeholder="Inventory Manager"
                className={INPUT_CLASS}
              />
            </div>
            <div>
              <label className={LABEL_CLASS}>Department</label>
              <select value={departmentNo} onChange={(e) => setDepartmentNo(e.target.value)} className={INPUT_CLASS}>
                <option value="">All Departments</option>
                {lookups.departments.map((d) => (
                  <option key={d.dept_no} value={d.dept_no}>
                    {d.dept_name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className={LABEL_CLASS}>Account Expiry Date (optional)</label>
              <input
                type="date"
                value={accountExpiresAt}
                onChange={(e) => setAccountExpiresAt(e.target.value)}
                className={INPUT_CLASS}
              />
            </div>
          </div>

          {!editing && (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className={LABEL_CLASS}>Default Branch Code</label>
                  <input
                    value={branchCode}
                    onChange={(e) => setBranchCode(e.target.value.toUpperCase())}
                    className={`${INPUT_CLASS} font-mono`}
                  />
                </div>
                <div>
                  <label className={LABEL_CLASS}>Default Branch Name</label>
                  <input
                    value={branchName}
                    onChange={(e) => setBranchName(e.target.value)}
                    className={INPUT_CLASS}
                  />
                </div>
              </div>

              <div>
                <label className={LABEL_CLASS}>Initial Password * (Argon2id + Policy Validated)</label>
                <div className="relative">
                  <input
                    type={showInitialPassword ? "text" : "password"}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    required
                    minLength={8}
                    placeholder="Minimum policy length with upper, lower, digit & symbol"
                    className={`${INPUT_CLASS} pr-10`}
                  />
                  <button
                    type="button"
                    onClick={() => setShowInitialPassword((v) => !v)}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 h-7 w-7 rounded-lg inline-flex items-center justify-center text-slate-400"
                  >
                    {showInitialPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              <ToggleSwitch
                label="Require Password Change on First Login"
                description="Forces user to rotate credentials on initial sign-in."
                checked={mustChange}
                onChange={setMustChange}
              />
            </>
          )}
        </div>
      </FormModalDialog>

      {/* Password Reset Modal */}
      <FormModalDialog
        open={Boolean(resetTarget)}
        title={`Reset Password · ${resetTarget?.full_name ?? ""}`}
        isEditing
        moduleLabel="User & Security Control"
        tabLabel="Credential Reset"
        tableBadge="app_users · sec_password_history"
        icon={KeyRound}
        isSaving={saving}
        submitLabel="Reset & Revoke Sessions"
        formError={resetError}
        onClose={() => setResetTarget(null)}
        onSubmit={handleResetSubmit}
      >
        <div className="space-y-4">
          <p className="text-xs text-slate-500 dark:text-emerald-200/70">
            Setting a new password validates against tenant policy, blocks reuse of recent passwords, and immediately terminates all active sessions for <strong>{resetTarget?.email}</strong>.
          </p>
          <div>
            <label className={LABEL_CLASS}>New Temporary Password *</label>
            <div className="relative">
              <input
                type={showResetPassword ? "text" : "password"}
                value={resetPwd}
                onChange={(e) => setResetPwd(e.target.value)}
                required
                minLength={8}
                className={`${INPUT_CLASS} pr-10`}
              />
              <button
                type="button"
                onClick={() => setShowResetPassword((v) => !v)}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 h-7 w-7 rounded-lg inline-flex items-center justify-center text-slate-400"
              >
                {showResetPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </div>
          <ToggleSwitch
            label="Force Change on Next Login"
            checked={resetMustChange}
            onChange={setResetMustChange}
          />
        </div>
      </FormModalDialog>

      {/* Integrated User Security Slide-Over Modal (Roles, Store Scopes, Effective Permissions & Activity) */}
      <ModalPortal>
        {drawerUser && (
          <div
            onClick={() => setDrawerUser(null)}
            className="fixed inset-0 z-[75] bg-slate-950/55 backdrop-blur-md flex items-center justify-end"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-2xl h-full flex flex-col glass-elevated shadow-2xl border-l border-slate-200/80 dark:border-emerald-300/[0.12] overflow-hidden"
            >
              {/* Header */}
              <div className="px-5 py-4 border-b border-slate-200/75 dark:border-emerald-300/[0.1] flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <UserAvatar src={drawerUser.avatar_url} name={drawerUser.full_name} size="md" shape="rounded" />
                  <div className="min-w-0">
                    <h3 className="text-sm font-bold text-slate-900 dark:text-emerald-50 truncate">
                      {drawerUser.full_name}
                    </h3>
                    <p className="text-[11px] text-slate-400 truncate">
                      {drawerUser.email} {drawerUser.username ? `· @${drawerUser.username}` : ""}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setDrawerUser(null)}
                  className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-emerald-100"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              {/* Tabs */}
              <div className="px-5 py-2.5 border-b border-slate-200/75 dark:border-emerald-300/[0.08] flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setDrawerTab("access")}
                    className={`rounded-lg px-3 py-1.5 text-xs font-semibold ${
                      drawerTab === "access"
                        ? "bg-indigo-600 dark:bg-emerald-600 text-white"
                        : "surface-subtle text-slate-600 dark:text-emerald-200/70"
                    }`}
                  >
                    Roles, Scopes &amp; Permissions
                  </button>
                  <button
                    type="button"
                    onClick={() => setDrawerTab("activity")}
                    className={`rounded-lg px-3 py-1.5 text-xs font-semibold ${
                      drawerTab === "activity"
                        ? "bg-indigo-600 dark:bg-emerald-600 text-white"
                        : "surface-subtle text-slate-600 dark:text-emerald-200/70"
                    }`}
                  >
                    Login &amp; Audit History
                  </button>
                </div>

                {drawerTab === "access" && canEdit && (
                  <button
                    type="button"
                    disabled={!accessDirty || savingAccess}
                    onClick={() => void handleSaveAccess()}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-b from-indigo-600 to-indigo-700 dark:from-emerald-500 dark:to-[#006A4E] disabled:opacity-45 px-3.5 py-1.5 text-xs font-semibold text-white"
                  >
                    {savingAccess ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5" />}
                    {accessDirty ? "Save Access" : "Saved"}
                  </button>
                )}
              </div>

              {/* Body */}
              <div className="flex-1 overflow-y-auto p-5 space-y-4">
                {drawerLoading ? (
                  <div className="space-y-3">
                    {[1, 2, 3].map((i) => (
                      <div key={i} className="h-24 rounded-xl skeleton-shimmer" />
                    ))}
                  </div>
                ) : drawerTab === "access" && accessDetail ? (
                  <>
                    {accessDetail.sod_conflicts.length > 0 && (
                      <div className="rounded-xl border border-rose-200 dark:border-rose-400/35 bg-rose-50/90 dark:bg-rose-500/15 p-3.5 text-xs text-rose-800 dark:text-rose-200 space-y-1">
                        <div className="flex items-center gap-1.5 font-bold">
                          <ShieldAlert className="h-4 w-4" />
                          Active Segregation of Duties Warning(s)
                        </div>
                        {accessDetail.sod_conflicts.map((c) => (
                          <div key={c.sod_rule_no}>
                            <span className="font-mono font-semibold">{c.rule_code}</span>: {c.rule_name} ({c.severity})
                          </div>
                        ))}
                      </div>
                    )}

                    {/* Direct Roles */}
                    <div className="space-y-2.5">
                      <div className="text-xs font-bold text-slate-900 dark:text-emerald-50">Direct RBAC Roles</div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        {lookups.roles.map((r) => {
                          const selected = roleNos.includes(r.role_no);
                          return (
                            <button
                              key={r.role_no}
                              type="button"
                              onClick={() => {
                                if (!canEdit) return;
                                setRoleNos((prev) =>
                                  prev.includes(r.role_no) ? prev.filter((x) => x !== r.role_no) : [...prev, r.role_no]
                                );
                                setAccessDirty(true);
                              }}
                              className={`text-left rounded-xl border px-3 py-2.5 transition flex items-start justify-between gap-2 ${
                                selected
                                  ? "bg-indigo-50/85 dark:bg-emerald-500/15 border-indigo-400 dark:border-emerald-400/50"
                                  : "surface-subtle hover:border-slate-300 dark:hover:border-emerald-300/25"
                              }`}
                            >
                              <div className="min-w-0">
                                <div className="text-xs font-semibold text-slate-900 dark:text-emerald-50 truncate">
                                  {r.role_name}
                                </div>
                                <div className="font-mono text-[10px] text-slate-400">{r.role_code}</div>
                              </div>
                              <span
                                className={`h-4 w-4 rounded flex items-center justify-center shrink-0 mt-0.5 border ${
                                  selected
                                    ? "bg-indigo-600 dark:bg-emerald-500 border-indigo-600 dark:border-emerald-400 text-white"
                                    : "border-slate-300 dark:border-emerald-300/25"
                                }`}
                              >
                                {selected && <Check className="h-3 w-3" />}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {/* Department / Store Scopes */}
                    <div className="space-y-2.5 pt-2 border-t border-slate-200/75 dark:border-emerald-300/[0.08]">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold text-slate-900 dark:text-emerald-50 flex items-center gap-1.5">
                          <Building2 className="h-3.5 w-3.5 text-indigo-500 dark:text-emerald-300" />
                          Department / Store Scope
                        </span>
                        <span className="text-[10.5px] text-slate-400">
                          {deptNos.length === 0 ? "Org-wide (no store restriction)" : `${deptNos.length} scoped`}
                        </span>
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {lookups.departments.map((d) => {
                          const selected = deptNos.includes(d.dept_no);
                          return (
                            <button
                              key={d.dept_no}
                              type="button"
                              onClick={() => {
                                if (!canEdit) return;
                                setDeptNos((prev) =>
                                  prev.includes(d.dept_no) ? prev.filter((x) => x !== d.dept_no) : [...prev, d.dept_no]
                                );
                                setAccessDirty(true);
                              }}
                              className={`rounded-lg border px-2.5 py-1 text-[11px] font-semibold transition ${
                                selected
                                  ? "bg-indigo-600 dark:bg-emerald-600 border-indigo-600 text-white"
                                  : "surface-subtle text-slate-600 dark:text-emerald-200/75"
                              }`}
                            >
                              {d.dept_name}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {/* Effective Permissions Preview */}
                    <div className="space-y-2 pt-2 border-t border-slate-200/75 dark:border-emerald-300/[0.08]">
                      <div className="text-xs font-bold text-slate-900 dark:text-emerald-50">
                        Effective Permissions{" "}
                        <span className="font-mono font-normal text-slate-400">
                          ({accessDetail.user.is_superuser
                            ? "SUPERUSER — ALL"
                            : Object.keys(accessDetail.effective_permissions).length})
                        </span>
                      </div>
                      {accessDetail.user.is_superuser ? (
                        <div className="rounded-xl surface-subtle p-3 text-xs text-emerald-700 dark:text-emerald-300 font-semibold">
                          Super Administrator — unrestricted access across all ERP modules (subject to audit &amp; four-eyes self-approval guards).
                        </div>
                      ) : Object.keys(accessDetail.effective_permissions).length === 0 ? (
                        <div className="rounded-xl surface-subtle p-3 text-xs text-slate-400">
                          Default-deny active: assign at least one role to grant module access.
                        </div>
                      ) : (
                        <div className="rounded-xl border border-slate-200/75 dark:border-emerald-300/[0.09] divide-y divide-slate-100 dark:divide-emerald-300/[0.06] max-h-60 overflow-y-auto">
                          {Object.entries(accessDetail.effective_permissions).map(([code, acts]) => (
                            <div key={code} className="px-3 py-2 flex items-center justify-between gap-2 text-[11px]">
                              <span className="font-mono font-semibold text-indigo-600 dark:text-emerald-300">{code}</span>
                              <span className="font-mono text-[10px] text-slate-500 dark:text-emerald-200/70">
                                {acts.join(" · ")}
                              </span>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </>
                ) : (
                  activityData && (
                    <div className="space-y-4">
                      <div>
                        <div className="text-xs font-bold text-slate-900 dark:text-emerald-50 mb-2">
                          Recent Sign-In Events ({activityData.logins.length})
                        </div>
                        <div className="rounded-xl border border-slate-200/75 dark:border-emerald-300/[0.09] divide-y divide-slate-100 dark:divide-emerald-300/[0.06] max-h-64 overflow-y-auto">
                          {activityData.logins.length === 0 ? (
                            <div className="p-4 text-xs text-slate-400 text-center">No sign-in history recorded.</div>
                          ) : (
                            activityData.logins.map((l, i) => (
                              <div key={i} className="p-3 flex items-center justify-between gap-2 text-xs">
                                <div>
                                  <div className="font-mono font-semibold text-[11px]">{String(l.event_type || "")}</div>
                                  <div className="text-[10.5px] text-slate-400">
                                    {String(l.device_name || "—")} · {String(l.ip_address || "")} ·{" "}
                                    {String(l.timestamp || "").slice(0, 19).replace("T", " ")}
                                  </div>
                                </div>
                                <ToneBadge value={l.success ? "SUCCESS" : "FAILED"} />
                              </div>
                            ))
                          )}
                        </div>
                      </div>

                      <div>
                        <div className="text-xs font-bold text-slate-900 dark:text-emerald-50 mb-2">
                          Recent Audit Trail ({activityData.audits.length})
                        </div>
                        <div className="rounded-xl border border-slate-200/75 dark:border-emerald-300/[0.09] divide-y divide-slate-100 dark:divide-emerald-300/[0.06] max-h-64 overflow-y-auto">
                          {activityData.audits.length === 0 ? (
                            <div className="p-4 text-xs text-slate-400 text-center">No audit records yet.</div>
                          ) : (
                            activityData.audits.map((a, i) => (
                              <div key={i} className="p-3 flex items-center justify-between gap-2 text-xs">
                                <div>
                                  <div className="font-mono font-semibold text-[11px] text-indigo-600 dark:text-emerald-300">
                                    {String(a.action || "")}
                                  </div>
                                  <div className="text-[10.5px] text-slate-400">
                                    {String(a.resource || "")} · {String(a.timestamp || "").slice(0, 19).replace("T", " ")}
                                  </div>
                                </div>
                                <ToneBadge value={String(a.outcome || "SUCCESS")} />
                              </div>
                            ))
                          )}
                        </div>
                      </div>
                    </div>
                  )
                )}
              </div>
            </div>
          </div>
        )}
      </ModalPortal>
    </UacShell>
  );
}
