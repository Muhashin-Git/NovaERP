"use client";

import React, { useMemo, useState } from "react";
import {
  Award,
  Building2,
  Check,
  Edit3,
  Mail,
  MapPin,
  Phone,
  Search,
  Sparkles,
  User,
  UserPlus,
  Users,
} from "lucide-react";
import type { PosTerminalState } from "../../hooks/usePosTerminal";
import type { PosCustomer } from "../../types";
import { formatMoney } from "../../utils";
import { ModalShell } from "./ModalShell";

const TIERS: Array<PosCustomer["tier"]> = ["Silver", "Gold", "Platinum"];

interface CustomerFormDraft {
  editingId: string | null;
  customerType: "individual" | "corporate";
  name: string;
  companyName: string;
  taxId: string;
  phone: string;
  email: string;
  address: string;
  tier: PosCustomer["tier"];
  storeCredit: string;
  notes: string;
}

const EMPTY_DRAFT: CustomerFormDraft = {
  editingId: null,
  customerType: "individual",
  name: "",
  companyName: "",
  taxId: "",
  phone: "",
  email: "",
  address: "",
  tier: "Silver",
  storeCredit: "0",
  notes: "",
};

export function CustomerFormModal({
  open,
  pos,
  onClose,
}: {
  open: boolean;
  pos: PosTerminalState;
  onClose: () => void;
}) {
  const [mode, setMode] = useState<"directory" | "form">("directory");
  const [query, setQuery] = useState("");
  const [tierFilter, setTierFilter] = useState<"ALL" | PosCustomer["tier"]>("ALL");
  const [draft, setDraft] = useState<CustomerFormDraft>(EMPTY_DRAFT);
  const [formError, setFormError] = useState("");

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return pos.customers.filter((c) => {
      if (tierFilter !== "ALL" && c.tier !== tierFilter) return false;
      if (!q) return true;
      return (
        c.name.toLowerCase().includes(q) ||
        c.phone.toLowerCase().includes(q) ||
        c.email.toLowerCase().includes(q) ||
        (c.companyName || "").toLowerCase().includes(q) ||
        c.tier.toLowerCase().includes(q)
      );
    });
  }, [pos.customers, query, tierFilter]);

  const startCreate = () => {
    setDraft(EMPTY_DRAFT);
    setFormError("");
    setMode("form");
  };

  const startEdit = (customer: PosCustomer) => {
    setDraft({
      editingId: customer.id,
      customerType: customer.customerType ?? "individual",
      name: customer.name,
      companyName: customer.companyName ?? "",
      taxId: customer.taxId ?? "",
      phone: customer.phone === "—" ? "" : customer.phone,
      email: customer.email === "—" ? "" : customer.email,
      address: customer.address ?? "",
      tier: customer.tier === "Walk-In" ? "Silver" : customer.tier,
      storeCredit: String(customer.storeCredit || 0),
      notes: customer.notes ?? "",
    });
    setFormError("");
    setMode("form");
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!draft.name.trim()) {
      setFormError("Customer full name is required.");
      return;
    }
    if (draft.email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(draft.email.trim())) {
      setFormError("Please enter a valid email address.");
      return;
    }

    const creditVal = parseFloat(draft.storeCredit);
    const cleanCredit = Number.isFinite(creditVal) && creditVal >= 0 ? creditVal : 0;

    if (draft.editingId) {
      pos.updateCustomer(draft.editingId, {
        name: draft.name.trim(),
        phone: draft.phone.trim() || "—",
        email: draft.email.trim() || "—",
        customerType: draft.customerType,
        companyName: draft.companyName.trim() || undefined,
        taxId: draft.taxId.trim() || undefined,
        address: draft.address.trim() || undefined,
        tier: draft.tier,
        storeCredit: cleanCredit,
        notes: draft.notes.trim() || undefined,
      });
      pos.setSelectedCustomerId(draft.editingId);
    } else {
      pos.createCustomer({
        name: draft.name.trim(),
        phone: draft.phone.trim(),
        email: draft.email.trim(),
        customerType: draft.customerType,
        companyName: draft.companyName.trim(),
        taxId: draft.taxId.trim(),
        address: draft.address.trim(),
        tier: draft.tier,
        storeCredit: cleanCredit,
        notes: draft.notes.trim(),
      });
    }

    setMode("directory");
    setDraft(EMPTY_DRAFT);
    onClose();
  };

  const initials = (draft.name.trim() || "NC")
    .split(" ")
    .filter(Boolean)
    .map((w) => w[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  return (
    <ModalShell
      open={open}
      onClose={() => {
        setMode("directory");
        onClose();
      }}
      title={
        mode === "directory"
          ? "Customer CRM & Loyalty Directory"
          : draft.editingId
          ? "Edit Customer Profile"
          : "Enroll New Loyalty Member"
      }
      subtitle={
        mode === "directory"
          ? "Select, edit, or enroll customers for loyalty rewards, corporate VAT invoicing & store credit"
          : "Instant member card provisioning with welcome points & delivery profile"
      }
      icon={mode === "directory" ? <Users className="h-4 w-4" /> : <UserPlus className="h-4 w-4" />}
      badge={`${pos.customers.length} Members`}
      maxWidth="max-w-2xl"
    >
      {mode === "directory" ? (
        <div className="space-y-3.5">
          {/* Search + Filter + New CTA */}
          <div className="flex flex-col sm:flex-row sm:items-center gap-2">
            <div className="relative flex-1">
              <Search className="h-3.5 w-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search by name, company, phone, email, or tier..."
                className="w-full h-9 rounded-xl border border-slate-200/90 dark:border-emerald-300/[0.15] bg-slate-50 dark:bg-emerald-300/[0.05] pl-8 pr-3 text-xs text-slate-900 dark:text-emerald-50 focus:bg-white dark:focus:bg-[#0b221c] focus:border-indigo-400 dark:focus:border-emerald-400/50 focus:outline-none transition"
              />
            </div>
            <button
              type="button"
              onClick={startCreate}
              className="h-9 px-3.5 rounded-xl bg-gradient-to-r from-indigo-600 to-blue-600 dark:from-[#006A4E] dark:to-emerald-500 text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 shadow-sm shrink-0 hover:opacity-95 transition"
            >
              <UserPlus className="h-3.5 w-3.5" />
              New Member
            </button>
          </div>

          {/* Tier Filter Pills */}
          <div className="flex items-center gap-1.5 flex-wrap">
            {(["ALL", "Platinum", "Gold", "Silver"] as const).map((tier) => (
              <button
                key={tier}
                type="button"
                onClick={() => setTierFilter(tier)}
                className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold border transition ${
                  tierFilter === tier
                    ? "bg-indigo-600 dark:bg-emerald-500/25 text-white dark:text-emerald-100 border-indigo-600 dark:border-emerald-400/40"
                    : "surface-subtle text-slate-500 dark:text-emerald-200/65 hover:text-slate-900 dark:hover:text-emerald-50"
                }`}
              >
                {tier === "ALL" ? "All Tiers" : tier}
              </button>
            ))}
          </div>

          {/* Member Directory List */}
          <div className="space-y-2 max-h-[380px] overflow-y-auto pr-0.5">
            {filtered.length === 0 ? (
              <div className="py-10 text-center text-xs text-slate-500 dark:text-emerald-200/60">
                No matching customers found. Click <strong>New Member</strong> to enroll one.
              </div>
            ) : (
              filtered.map((cust) => {
                const selected = cust.id === pos.selectedCustomerId;
                return (
                  <div
                    key={cust.id}
                    onClick={() => {
                      pos.setSelectedCustomerId(cust.id);
                      pos.setRedeemPoints(0);
                      onClose();
                    }}
                    role="button"
                    tabIndex={0}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        pos.setSelectedCustomerId(cust.id);
                        pos.setRedeemPoints(0);
                        onClose();
                      }
                    }}
                    className={`w-full flex items-center justify-between gap-3 rounded-xl border p-3 text-left transition cursor-pointer ${
                      selected
                        ? "border-indigo-500 dark:border-emerald-400 bg-indigo-50/80 dark:bg-emerald-500/15"
                        : "border-slate-200/85 dark:border-emerald-300/[0.11] bg-white dark:bg-[#09201a]/75 hover:border-indigo-300 dark:hover:border-emerald-400/35"
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="h-9 w-9 rounded-full bg-gradient-to-br from-indigo-600 to-sky-500 dark:from-[#006A4E] dark:to-emerald-500 text-white text-xs font-bold flex items-center justify-center shrink-0">
                        {cust.name
                          .split(" ")
                          .map((w) => w[0])
                          .join("")
                          .slice(0, 2)
                          .toUpperCase()}
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="text-xs font-bold text-slate-900 dark:text-emerald-50">
                            {cust.name}
                          </span>
                          <span className="rounded-full bg-amber-50 dark:bg-amber-400/15 border border-amber-200/80 dark:border-amber-400/30 px-2 py-0.2 text-[10px] font-bold text-amber-700 dark:text-amber-300">
                            {cust.tier}
                          </span>
                          {cust.customerType === "corporate" && (
                            <span className="rounded-full bg-sky-50 dark:bg-teal-500/15 border border-sky-200 dark:border-teal-400/30 px-1.5 py-0.2 text-[9.5px] font-semibold text-sky-700 dark:text-teal-200">
                              B2B
                            </span>
                          )}
                        </div>
                        <div className="text-[11px] text-slate-500 dark:text-emerald-200/60 mt-0.5 truncate">
                          {cust.phone} · {cust.email}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-2.5 shrink-0">
                      <div className="text-right text-[11px] tabular-nums">
                        <div className="inline-flex items-center gap-1 font-bold text-indigo-600 dark:text-emerald-300">
                          <Award className="h-3 w-3" />
                          {cust.points.toLocaleString()} pts
                        </div>
                        <div className="text-[10.5px] text-slate-400 dark:text-emerald-200/50">
                          {cust.storeCredit > 0
                            ? `Credit ${formatMoney(cust.storeCredit)}`
                            : `${cust.visits} visits`}
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          startEdit(cust);
                        }}
                        title="Edit customer profile"
                        className="h-8 w-8 rounded-lg border border-slate-200 dark:border-emerald-300/15 bg-slate-50 dark:bg-emerald-300/[0.06] text-slate-500 dark:text-emerald-200 hover:text-indigo-600 dark:hover:text-emerald-100 flex items-center justify-center transition"
                      >
                        <Edit3 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4">
          {/* Live Digital Loyalty Card Preview */}
          <div className="relative rounded-2xl overflow-hidden p-4 text-white bg-gradient-to-br from-indigo-600 via-blue-600 to-sky-500 dark:from-[#006A4E] dark:via-emerald-600 dark:to-teal-500 shadow-md">
            <div className="pointer-events-none absolute -top-10 -right-10 h-32 w-32 rounded-full bg-white/15 blur-2xl" />
            <div className="relative flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <div className="h-11 w-11 rounded-xl bg-white/20 backdrop-blur border border-white/30 flex items-center justify-center text-sm font-extrabold shrink-0">
                  {initials}
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 text-[10px] uppercase tracking-[0.14em] text-white/80 font-semibold">
                    <Sparkles className="h-3 w-3" />
                    NovaERP Loyalty Pass · {draft.tier}
                  </div>
                  <div className="text-base font-bold truncate mt-0.5">
                    {draft.name.trim() || "New Member Name"}
                  </div>
                  <div className="text-[11px] text-white/80 truncate">
                    {draft.customerType === "corporate" && draft.companyName
                      ? draft.companyName
                      : draft.email || draft.phone || "Instant Digital Receipts Enabled"}
                  </div>
                </div>
              </div>
              <div className="text-right shrink-0">
                <div className="text-[10px] uppercase tracking-wider text-white/75">
                  {draft.editingId ? "Store Credit" : "Welcome Bonus"}
                </div>
                <div className="text-lg font-extrabold tabular-nums">
                  {draft.editingId
                    ? formatMoney(parseFloat(draft.storeCredit) || 0)
                    : "+100 pts"}
                </div>
              </div>
            </div>
          </div>

          {formError && (
            <div className="rounded-xl border border-rose-200 dark:border-rose-400/30 bg-rose-50 dark:bg-rose-500/15 px-3.5 py-2 text-xs font-medium text-rose-700 dark:text-rose-200">
              {formError}
            </div>
          )}

          {/* Account Type Segmented Selector */}
          <div className="grid grid-cols-2 gap-2">
            {[
              { id: "individual" as const, label: "Individual Retail", icon: User },
              { id: "corporate" as const, label: "Corporate / B2B Account", icon: Building2 },
            ].map((opt) => {
              const active = draft.customerType === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setDraft((d) => ({ ...d, customerType: opt.id }))}
                  className={`h-10 rounded-xl border px-3 text-xs font-semibold flex items-center justify-center gap-2 transition ${
                    active
                      ? "border-indigo-500 dark:border-emerald-400 bg-indigo-50 dark:bg-emerald-500/15 text-indigo-700 dark:text-emerald-200"
                      : "border-slate-200/85 dark:border-emerald-300/[0.12] bg-white dark:bg-emerald-300/[0.04] text-slate-600 dark:text-emerald-200/70"
                  }`}
                >
                  <opt.icon className="h-3.5 w-3.5" />
                  {opt.label}
                </button>
              );
            })}
          </div>

          {/* Primary Contact Fields */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="sm:col-span-2">
              <label className="block text-[11px] font-semibold text-slate-600 dark:text-emerald-200/75 mb-1">
                Full Name <span className="text-rose-500">*</span>
              </label>
              <input
                required
                type="text"
                value={draft.name}
                onChange={(e) => {
                  setFormError("");
                  setDraft((d) => ({ ...d, name: e.target.value }));
                }}
                placeholder="e.g. Mahmudul Hasan"
                className="w-full h-9 rounded-xl border border-slate-200/90 dark:border-emerald-300/[0.15] bg-slate-50/80 dark:bg-emerald-300/[0.05] px-3 text-xs text-slate-900 dark:text-emerald-50 focus:bg-white dark:focus:bg-[#0b221c] focus:border-indigo-400 focus:outline-none transition"
              />
            </div>

            {draft.customerType === "corporate" && (
              <>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 dark:text-emerald-200/75 mb-1">
                    Company / Organization
                  </label>
                  <input
                    type="text"
                    value={draft.companyName}
                    onChange={(e) => setDraft((d) => ({ ...d, companyName: e.target.value }))}
                    placeholder="e.g. Apex Retail Group Ltd."
                    className="w-full h-9 rounded-xl border border-slate-200/90 dark:border-emerald-300/[0.15] bg-slate-50/80 dark:bg-emerald-300/[0.05] px-3 text-xs text-slate-900 dark:text-emerald-50 focus:outline-none focus:border-indigo-400"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 dark:text-emerald-200/75 mb-1">
                    VAT / BIN / Tax ID
                  </label>
                  <input
                    type="text"
                    value={draft.taxId}
                    onChange={(e) => setDraft((d) => ({ ...d, taxId: e.target.value }))}
                    placeholder="e.g. BIN-004192837"
                    className="w-full h-9 rounded-xl border border-slate-200/90 dark:border-emerald-300/[0.15] bg-slate-50/80 dark:bg-emerald-300/[0.05] px-3 text-xs font-mono text-slate-900 dark:text-emerald-50 focus:outline-none focus:border-indigo-400"
                  />
                </div>
              </>
            )}

            <div>
              <label className="block text-[11px] font-semibold text-slate-600 dark:text-emerald-200/75 mb-1">
                Phone Number
              </label>
              <div className="relative">
                <Phone className="h-3.5 w-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={draft.phone}
                  onChange={(e) => setDraft((d) => ({ ...d, phone: e.target.value }))}
                  placeholder="+880 17XX-XXXXXX"
                  className="w-full h-9 rounded-xl border border-slate-200/90 dark:border-emerald-300/[0.15] bg-slate-50/80 dark:bg-emerald-300/[0.05] pl-8 pr-3 text-xs text-slate-900 dark:text-emerald-50 focus:outline-none focus:border-indigo-400"
                />
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-slate-600 dark:text-emerald-200/75 mb-1">
                Email Address (Digital Receipt)
              </label>
              <div className="relative">
                <Mail className="h-3.5 w-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="email"
                  value={draft.email}
                  onChange={(e) => {
                    setFormError("");
                    setDraft((d) => ({ ...d, email: e.target.value }));
                  }}
                  placeholder="customer@domain.com"
                  className="w-full h-9 rounded-xl border border-slate-200/90 dark:border-emerald-300/[0.15] bg-slate-50/80 dark:bg-emerald-300/[0.05] pl-8 pr-3 text-xs text-slate-900 dark:text-emerald-50 focus:outline-none focus:border-indigo-400"
                />
              </div>
            </div>

            <div className="sm:col-span-2">
              <label className="block text-[11px] font-semibold text-slate-600 dark:text-emerald-200/75 mb-1">
                Default Delivery Address
              </label>
              <div className="relative">
                <MapPin className="h-3.5 w-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={draft.address}
                  onChange={(e) => setDraft((d) => ({ ...d, address: e.target.value }))}
                  placeholder="House, Road, Block, City (auto-fills Delivery orders)"
                  className="w-full h-9 rounded-xl border border-slate-200/90 dark:border-emerald-300/[0.15] bg-slate-50/80 dark:bg-emerald-300/[0.05] pl-8 pr-3 text-xs text-slate-900 dark:text-emerald-50 focus:outline-none focus:border-indigo-400"
                />
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-slate-600 dark:text-emerald-200/75 mb-1">
                Loyalty Tier
              </label>
              <div className="grid grid-cols-3 gap-1.5">
                {TIERS.map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => setDraft((d) => ({ ...d, tier: t }))}
                    className={`h-9 rounded-xl border text-[11px] font-bold transition ${
                      draft.tier === t
                        ? "border-amber-400 bg-amber-50 dark:bg-amber-400/20 text-amber-800 dark:text-amber-200"
                        : "border-slate-200/85 dark:border-emerald-300/[0.12] text-slate-500 dark:text-emerald-200/60"
                    }`}
                  >
                    {t}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-slate-600 dark:text-emerald-200/75 mb-1">
                Store Credit Balance ($)
              </label>
              <input
                type="number"
                min="0"
                step="0.01"
                value={draft.storeCredit}
                onChange={(e) => setDraft((d) => ({ ...d, storeCredit: e.target.value }))}
                className="w-full h-9 rounded-xl border border-slate-200/90 dark:border-emerald-300/[0.15] bg-slate-50/80 dark:bg-emerald-300/[0.05] px-3 text-xs font-bold tabular-nums text-slate-900 dark:text-emerald-50 focus:outline-none focus:border-indigo-400"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-[11px] font-semibold text-slate-600 dark:text-emerald-200/75 mb-1">
                Cashier / CRM Note
              </label>
              <input
                type="text"
                value={draft.notes}
                onChange={(e) => setDraft((d) => ({ ...d, notes: e.target.value }))}
                placeholder="e.g. Prefers eco-bag, VIP corporate invoice copy..."
                className="w-full h-9 rounded-xl border border-slate-200/90 dark:border-emerald-300/[0.15] bg-slate-50/80 dark:bg-emerald-300/[0.05] px-3 text-xs text-slate-900 dark:text-emerald-50 focus:outline-none focus:border-indigo-400"
              />
            </div>
          </div>

          {/* Actions */}
          <div className="flex items-center justify-between gap-2.5 pt-2 border-t border-slate-200/75 dark:border-emerald-300/[0.10]">
            <button
              type="button"
              onClick={() => setMode("directory")}
              className="h-9 px-4 rounded-xl border border-slate-200/90 dark:border-emerald-300/[0.14] text-xs font-semibold text-slate-600 dark:text-emerald-200 hover:bg-slate-100 dark:hover:bg-emerald-300/10 transition"
            >
              Back to Directory
            </button>
            <button
              type="submit"
              className="h-9 px-5 rounded-xl bg-gradient-to-r from-indigo-600 to-blue-600 dark:from-[#006A4E] dark:to-emerald-500 text-white text-xs font-bold shadow-luminous dark:shadow-luminous-emerald inline-flex items-center gap-1.5 hover:opacity-95 transition"
            >
              <Check className="h-3.5 w-3.5" />
              {draft.editingId ? "Save & Attach Customer" : "Enroll & Attach Customer"}
            </button>
          </div>
        </form>
      )}
    </ModalShell>
  );
}
