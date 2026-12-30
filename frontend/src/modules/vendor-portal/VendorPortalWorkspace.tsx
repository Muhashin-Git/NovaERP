"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  Award,
  Building2,
  FileCheck2,
  FileText,
  Gavel,
  Plus,
  RefreshCw,
  Send,
  Sparkles,
  Star,
} from "lucide-react";
import { apiRequest } from "@/lib/api";
import { useToast } from "@/providers/ToastProvider";

interface Supplier {
  supplier_no: number;
  supplier_code: string;
  supplier_name: string;
  contact_person?: string | null;
  email?: string | null;
  phone?: string | null;
  category?: string | null;
  payment_terms?: string | null;
  rating: number;
  portal_access_code?: string | null;
  status: string;
}

interface RfqBid {
  bid_no: number;
  rfq_no: number;
  bid_code: string;
  supplier_no: number;
  supplier_name: string;
  supplier_rating: number;
  quoted_total: number;
  tax_amount: number;
  discount_amount: number;
  delivery_lead_days: number;
  warranty_terms?: string | null;
  notes?: string | null;
  ai_score: number;
  status: string;
}

interface RfqItem {
  rfq_no: number;
  rfq_code: string;
  title: string;
  department_name?: string | null;
  description?: string | null;
  currency_code: string;
  estimated_budget: number;
  status: string;
  awarded_po_no?: number | null;
  items: Array<{ item_code?: string; item_name: string; qty: number; target_price: number }>;
  bids: RfqBid[];
}

interface PoSummary {
  po_no: number;
  po_code: string;
  supplier_name: string;
  total_amount: number;
  status: string;
  grn_code?: string | null;
  grn_qa_status?: string | null;
}

interface VendorPortalOverview {
  kpis: {
    approved_suppliers: number;
    open_rfqs: number;
    submitted_bids: number;
    active_pos: number;
    matched_invoices: number;
  };
  suppliers: Supplier[];
  rfqs: RfqItem[];
  purchase_orders: PoSummary[];
}

export default function VendorPortalWorkspace() {
  const { toast } = useToast();
  const [data, setData] = useState<VendorPortalOverview | null>(null);
  const [loading, setLoading] = useState(true);
  const [portalMode, setPortalMode] = useState<"BUYER" | "SUPPLIER">("BUYER");
  const [activeTab, setActiveTab] = useState<"RFQS" | "POS" | "SUPPLIERS">("RFQS");

  // Bid Form State
  const [bidRfqNo, setBidRfqNo] = useState<number | null>(null);
  const [bidSupplierNo, setBidSupplierNo] = useState<number | "">("");
  const [bidTotal, setBidTotal] = useState("");
  const [bidLeadDays, setBidLeadDays] = useState("6");
  const [bidWarranty, setBidWarranty] = useState("24 Months Replacement");
  const [bidNotes, setBidNotes] = useState("");

  // New RFQ Form
  const [rfqTitle, setRfqTitle] = useState("");
  const [rfqItemName, setRfqItemName] = useState("");
  const [rfqQty, setRfqQty] = useState("50");
  const [rfqTargetPrice, setRfqTargetPrice] = useState("120");

  // New Supplier Form
  const [supCode, setSupCode] = useState("");
  const [supName, setSupName] = useState("");
  const [supEmail, setSupEmail] = useState("");

  const loadData = useCallback(async () => {
    try {
      const res = await apiRequest<VendorPortalOverview>("/vendor-portal/overview");
      setData(res);
      if (res.suppliers.length > 0 && bidSupplierNo === "") {
        setBidSupplierNo(res.suppliers[0].supplier_no);
      }
    } catch (err) {
      toast({
        title: "Failed to load Vendor Portal",
        description: err instanceof Error ? err.message : "Error fetching portal overview",
        variant: "error",
      });
    } finally {
      setLoading(false);
    }
  }, [bidSupplierNo, toast]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handlePublishRfq = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rfqTitle.trim() || !rfqItemName.trim()) return;
    try {
      const res = await apiRequest<{ rfq_code: string }>("/vendor-portal/rfqs", {
        method: "POST",
        body: JSON.stringify({
          title: rfqTitle,
          department_name: "Central Procurement",
          items: [
            {
              item_code: `SKU-${Date.now().toString().slice(-4)}`,
              item_name: rfqItemName,
              qty: Number(rfqQty) || 10,
              target_price: Number(rfqTargetPrice) || 100,
            },
          ],
        }),
      });
      setRfqTitle("");
      setRfqItemName("");
      toast({ title: `RFQ ${res.rfq_code} published to Vendor Portal`, variant: "success" });
      await loadData();
    } catch {
      toast({ title: "Could not publish RFQ", variant: "error" });
    }
  };

  const handleSubmitBid = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!bidRfqNo || !bidSupplierNo || !bidTotal) return;
    try {
      const res = await apiRequest<{ bid_code: string; ai_score: number }>(
        `/vendor-portal/rfqs/${bidRfqNo}/bids`,
        {
          method: "POST",
          body: JSON.stringify({
            supplier_no: Number(bidSupplierNo),
            quoted_total: Number(bidTotal),
            tax_amount: Number((Number(bidTotal) * 0.075).toFixed(2)),
            delivery_lead_days: Number(bidLeadDays) || 7,
            warranty_terms: bidWarranty,
            notes: bidNotes || undefined,
          }),
        }
      );
      setBidRfqNo(null);
      setBidTotal("");
      setBidNotes("");
      toast({
        title: `Bid ${res.bid_code} submitted`,
        description: `AI Comparative Score: ${res.ai_score}/100`,
        variant: "success",
      });
      await loadData();
    } catch (err) {
      toast({
        title: "Bid submission failed",
        description: err instanceof Error ? err.message : "Error",
        variant: "error",
      });
    }
  };

  const handleAwardBid = async (rfqNo: number, bidNo: number) => {
    try {
      const res = await apiRequest<{ po_code: string; grn_code: string }>(
        `/vendor-portal/rfqs/${rfqNo}/award/${bidNo}`,
        { method: "POST" }
      );
      toast({
        title: `Bid Awarded → ${res.po_code} Created`,
        description: `PO & GRN (${res.grn_code}) provisioned and ready for AI 3-Way Invoice Match!`,
        variant: "success",
      });
      await loadData();
    } catch (err) {
      toast({
        title: "Award failed",
        description: err instanceof Error ? err.message : "Error awarding bid",
        variant: "error",
      });
    }
  };

  const handleVendorSubmitInvoice = async (po: PoSummary) => {
    const invNo = `VINV-${po.po_code.slice(-4)}-${Date.now().toString().slice(-4)}`;
    try {
      const res = await apiRequest<{ invoice_number: string; match_status: string; variance_amount: number }>(
        "/vendor-portal/submit-invoice",
        {
          method: "POST",
          body: JSON.stringify({
            po_no: po.po_no,
            invoice_number: invNo,
          }),
        }
      );
      toast({
        title: `Vendor Invoice ${res.invoice_number} Submitted`,
        description: `Auto 3-Way Match Status: ${res.match_status} · Variance $${res.variance_amount.toFixed(2)}`,
        variant: "success",
      });
      await loadData();
    } catch {
      toast({ title: "Invoice submission failed", variant: "error" });
    }
  };

  const handleCreateSupplier = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!supCode.trim() || !supName.trim()) return;
    try {
      const res = await apiRequest<{ supplier_code: string; portal_access_code: string }>(
        "/vendor-portal/suppliers",
        {
          method: "POST",
          body: JSON.stringify({
            supplier_code: supCode,
            supplier_name: supName,
            email: supEmail || undefined,
          }),
        }
      );
      setSupCode("");
      setSupName("");
      setSupEmail("");
      toast({
        title: `Supplier ${res.supplier_code} onboarded`,
        description: `Portal Access Code: ${res.portal_access_code}`,
        variant: "success",
      });
      await loadData();
    } catch (err) {
      toast({
        title: "Could not add supplier",
        description: err instanceof Error ? err.message : "Duplicate or invalid input",
        variant: "error",
      });
    }
  };

  return (
    <div className="space-y-4">
      {/* Hero */}
      <section className="surface-card rounded-2xl p-5 overflow-hidden">
        <div className="top-sheen" />
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex items-start gap-3.5">
            <span className="h-12 w-12 rounded-2xl bg-gradient-to-br from-emerald-600 to-teal-600 text-white flex items-center justify-center shadow-sm shrink-0">
              <Building2 className="h-6 w-6" />
            </span>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-950 dark:text-white">
                  Self-Service Vendor Portal
                </h1>
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 dark:bg-emerald-500/15 border border-emerald-200 dark:border-emerald-400/30 px-2.5 py-0.5 text-[10.5px] font-semibold text-emerald-700 dark:text-emerald-300">
                  <Sparkles className="h-3 w-3" />
                  AI Bid Scoring & 1-Click PO Award
                </span>
              </div>
              <p className="text-[13px] text-slate-500 dark:text-emerald-100/65 mt-1">
                Publish RFQs, receive competitive supplier quotations, auto-score bids, award Purchase Orders, and let vendors submit invoices directly into AI 3-Way Matching.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex rounded-xl border border-slate-200 dark:border-emerald-300/20 p-1 bg-slate-50 dark:bg-emerald-300/[0.05]">
              {(["BUYER", "SUPPLIER"] as const).map((mode) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => setPortalMode(mode)}
                  className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                    portalMode === mode
                      ? "bg-white dark:bg-[#0e2d24] text-slate-900 dark:text-emerald-50 shadow-xs"
                      : "text-slate-500 dark:text-emerald-200/65"
                  }`}
                >
                  {mode === "BUYER" ? "Buyer Mode" : "Supplier Self-Service"}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={loadData}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-emerald-300/20 px-3 py-2 text-xs font-semibold"
            >
              <RefreshCw className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </section>

      {/* KPI Strip */}
      {data && (
        <section className="grid grid-cols-2 md:grid-cols-5 gap-3">
          {[
            { label: "Approved Suppliers", val: data.kpis.approved_suppliers },
            { label: "Open RFQs", val: data.kpis.open_rfqs },
            { label: "Vendor Bids", val: data.kpis.submitted_bids },
            { label: "Active POs", val: data.kpis.active_pos },
            { label: "AI 3-Way Matches", val: data.kpis.matched_invoices },
          ].map((k) => (
            <div key={k.label} className="surface-card rounded-2xl p-3.5">
              <div className="text-[10.5px] font-semibold uppercase text-slate-400">{k.label}</div>
              <div className="text-xl font-bold text-slate-950 dark:text-white mt-0.5 tabular-nums">{k.val}</div>
            </div>
          ))}
        </section>
      )}

      {/* Tabs */}
      <div className="flex flex-wrap gap-1.5">
        {(
          [
            { id: "RFQS", label: "Live RFQs & Bids", icon: Gavel },
            { id: "POS", label: "POs & Vendor Invoicing", icon: FileCheck2 },
            { id: "SUPPLIERS", label: "Supplier Directory", icon: Building2 },
          ] as const
        ).map((t) => {
          const Icon = t.icon;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setActiveTab(t.id)}
              className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold border transition ${
                activeTab === t.id
                  ? "bg-indigo-600 dark:bg-emerald-600 border-transparent text-white"
                  : "surface-card border-slate-200 dark:border-emerald-300/15 text-slate-600 dark:text-emerald-200"
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              {t.label}
            </button>
          );
        })}
      </div>

      {loading ? (
        <div className="surface-card rounded-2xl p-8 text-center text-xs text-slate-400">Loading Vendor Portal...</div>
      ) : activeTab === "RFQS" ? (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
          {/* Left: Publish RFQ (Buyer) or Submit Bid (Supplier) */}
          <section className="xl:col-span-4 space-y-4">
            {portalMode === "BUYER" ? (
              <form onSubmit={handlePublishRfq} className="surface-card rounded-2xl p-4 space-y-3">
                <h2 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                  <Plus className="h-4 w-4 text-indigo-500 dark:text-emerald-300" />
                  Publish New RFQ to Suppliers
                </h2>
                <input
                  required
                  value={rfqTitle}
                  onChange={(e) => setRfqTitle(e.target.value)}
                  placeholder="RFQ Title (e.g. Warehouse Handheld Scanners)"
                  className="w-full h-9 rounded-xl border border-slate-200 dark:border-emerald-300/20 bg-white dark:bg-[#09201a] px-3 text-xs"
                />
                <input
                  required
                  value={rfqItemName}
                  onChange={(e) => setRfqItemName(e.target.value)}
                  placeholder="Primary Item Description"
                  className="w-full h-9 rounded-xl border border-slate-200 dark:border-emerald-300/20 bg-white dark:bg-[#09201a] px-3 text-xs"
                />
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="number"
                    min="1"
                    value={rfqQty}
                    onChange={(e) => setRfqQty(e.target.value)}
                    placeholder="Qty"
                    className="h-9 rounded-xl border border-slate-200 dark:border-emerald-300/20 bg-white dark:bg-[#09201a] px-3 text-xs"
                  />
                  <input
                    type="number"
                    min="1"
                    value={rfqTargetPrice}
                    onChange={(e) => setRfqTargetPrice(e.target.value)}
                    placeholder="Target Unit $"
                    className="h-9 rounded-xl border border-slate-200 dark:border-emerald-300/20 bg-white dark:bg-[#09201a] px-3 text-xs"
                  />
                </div>
                <button
                  type="submit"
                  className="w-full rounded-xl bg-indigo-600 dark:bg-emerald-600 py-2 text-xs font-semibold text-white"
                >
                  Publish Open RFQ
                </button>
              </form>
            ) : null}

            {/* Vendor Bid Submission Box */}
            <form onSubmit={handleSubmitBid} className="surface-card rounded-2xl p-4 space-y-3">
              <h2 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                <Send className="h-4 w-4 text-emerald-500" />
                Supplier Bid Submission
              </h2>
              <select
                required
                value={bidRfqNo ?? ""}
                onChange={(e) => setBidRfqNo(e.target.value ? Number(e.target.value) : null)}
                className="w-full h-9 rounded-xl border border-slate-200 dark:border-emerald-300/20 bg-white dark:bg-[#09201a] px-3 text-xs"
              >
                <option value="">Select Open RFQ...</option>
                {(data?.rfqs || [])
                  .filter((r) => r.status === "OPEN")
                  .map((r) => (
                    <option key={r.rfq_no} value={r.rfq_no}>
                      {r.rfq_code} · {r.title}
                    </option>
                  ))}
              </select>
              <select
                required
                value={bidSupplierNo}
                onChange={(e) => setBidSupplierNo(Number(e.target.value))}
                className="w-full h-9 rounded-xl border border-slate-200 dark:border-emerald-300/20 bg-white dark:bg-[#09201a] px-3 text-xs"
              >
                {(data?.suppliers || []).map((s) => (
                  <option key={s.supplier_no} value={s.supplier_no}>
                    {s.supplier_code} · {s.supplier_name}
                  </option>
                ))}
              </select>
              <div className="grid grid-cols-2 gap-2">
                <input
                  required
                  type="number"
                  step="0.01"
                  value={bidTotal}
                  onChange={(e) => setBidTotal(e.target.value)}
                  placeholder="Quoted Total ($)"
                  className="h-9 rounded-xl border border-slate-200 dark:border-emerald-300/20 bg-white dark:bg-[#09201a] px-3 text-xs"
                />
                <input
                  type="number"
                  min="1"
                  value={bidLeadDays}
                  onChange={(e) => setBidLeadDays(e.target.value)}
                  placeholder="Lead Days"
                  className="h-9 rounded-xl border border-slate-200 dark:border-emerald-300/20 bg-white dark:bg-[#09201a] px-3 text-xs"
                />
              </div>
              <input
                value={bidWarranty}
                onChange={(e) => setBidWarranty(e.target.value)}
                placeholder="Warranty Terms"
                className="w-full h-9 rounded-xl border border-slate-200 dark:border-emerald-300/20 bg-white dark:bg-[#09201a] px-3 text-xs"
              />
              <button
                type="submit"
                className="w-full rounded-xl bg-emerald-600 hover:bg-emerald-500 py-2 text-xs font-semibold text-white"
              >
                Submit Competitive Bid
              </button>
            </form>
          </section>

          {/* Right: Live RFQs & AI Comparative Bids */}
          <section className="xl:col-span-8 space-y-3">
            {(data?.rfqs || []).map((rfq) => (
              <div key={rfq.rfq_no} className="surface-card rounded-2xl p-4 space-y-3">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-xs font-bold text-indigo-600 dark:text-emerald-300">
                        {rfq.rfq_code}
                      </span>
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-bold border ${
                          rfq.status === "AWARDED"
                            ? "bg-emerald-50 dark:bg-emerald-500/15 border-emerald-200 dark:border-emerald-400/30 text-emerald-700 dark:text-emerald-300"
                            : "bg-amber-50 dark:bg-amber-500/15 border-amber-200 dark:border-amber-400/30 text-amber-700 dark:text-amber-300"
                        }`}
                      >
                        {rfq.status}
                      </span>
                    </div>
                    <h3 className="text-sm font-bold text-slate-950 dark:text-white mt-0.5">{rfq.title}</h3>
                    <p className="text-xs text-slate-500 dark:text-emerald-200/65">
                      {rfq.department_name} · Est. Budget: <strong>${rfq.estimated_budget.toLocaleString()}</strong>
                    </p>
                  </div>
                  {rfq.status === "OPEN" && (
                    <button
                      type="button"
                      onClick={() => setBidRfqNo(rfq.rfq_no)}
                      className="rounded-xl border border-indigo-200 dark:border-emerald-400/30 bg-indigo-50/80 dark:bg-emerald-500/15 px-3 py-1.5 text-xs font-semibold text-indigo-700 dark:text-emerald-200"
                    >
                      Quote This RFQ
                    </button>
                  )}
                </div>

                {/* Comparative Bids Table */}
                {rfq.bids.length === 0 ? (
                  <div className="text-xs text-slate-400 italic">Awaiting supplier quotations...</div>
                ) : (
                  <div className="overflow-x-auto rounded-xl border border-slate-200/80 dark:border-emerald-300/15">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-slate-50 dark:bg-emerald-300/[0.06] text-[10.5px] uppercase text-slate-500">
                        <tr>
                          <th className="px-3 py-2">Supplier</th>
                          <th className="px-3 py-2 text-right">Quoted Total</th>
                          <th className="px-3 py-2 text-right">Lead Time</th>
                          <th className="px-3 py-2 text-right">AI Score</th>
                          <th className="px-3 py-2">Status</th>
                          <th className="px-3 py-2 text-right">Action</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-200/60 dark:divide-emerald-300/10">
                        {rfq.bids.map((b) => (
                          <tr key={b.bid_no}>
                            <td className="px-3 py-2">
                              <div className="font-semibold text-slate-900 dark:text-white">{b.supplier_name}</div>
                              <div className="text-[10.5px] text-slate-400">{b.bid_code} · {b.warranty_terms}</div>
                            </td>
                            <td className="px-3 py-2 text-right font-mono font-bold">${b.quoted_total.toLocaleString()}</td>
                            <td className="px-3 py-2 text-right">{b.delivery_lead_days} days</td>
                            <td className="px-3 py-2 text-right">
                              <span className="inline-flex items-center gap-1 rounded-full bg-indigo-50 dark:bg-emerald-500/15 px-2 py-0.5 font-mono font-bold text-indigo-700 dark:text-emerald-300">
                                {b.ai_score.toFixed(1)}
                              </span>
                            </td>
                            <td className="px-3 py-2 font-semibold">{b.status}</td>
                            <td className="px-3 py-2 text-right">
                              {rfq.status === "OPEN" && portalMode === "BUYER" && (
                                <button
                                  type="button"
                                  onClick={() => handleAwardBid(rfq.rfq_no, b.bid_no)}
                                  className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 hover:bg-emerald-500 px-2.5 py-1 text-[11px] font-semibold text-white"
                                >
                                  <Award className="h-3 w-3" />
                                  Award & Create PO
                                </button>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            ))}
          </section>
        </div>
      ) : activeTab === "POS" ? (
        <section className="surface-card rounded-2xl p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-slate-900 dark:text-white">
              Active Purchase Orders & Direct Vendor Invoice Submission
            </h2>
            <Link
              href="/procurement/forms/transaction/invoice-entry"
              className="text-xs font-semibold text-indigo-600 dark:text-emerald-300 hover:underline"
            >
              Open Full AI 3-Way Match Workbench →
            </Link>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {(data?.purchase_orders || []).map((po) => (
              <div key={po.po_no} className="rounded-xl border border-slate-200 dark:border-emerald-300/15 p-3.5 flex items-center justify-between gap-3">
                <div>
                  <div className="font-mono text-xs font-bold text-indigo-600 dark:text-emerald-300">{po.po_code}</div>
                  <div className="text-sm font-bold text-slate-900 dark:text-white">{po.supplier_name}</div>
                  <div className="text-xs text-slate-500 dark:text-emerald-200/65 mt-0.5">
                    Total: <strong>${po.total_amount.toFixed(2)}</strong> · GRN: <code>{po.grn_code || "Pending"}</code> ({po.grn_qa_status || "—"}) · Status: <strong>{po.status}</strong>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => handleVendorSubmitInvoice(po)}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 dark:bg-emerald-600 hover:opacity-95 px-3 py-2 text-xs font-semibold text-white shrink-0"
                >
                  <FileText className="h-3.5 w-3.5" />
                  Submit Invoice (AI Match)
                </button>
              </div>
            ))}
          </div>
        </section>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <form onSubmit={handleCreateSupplier} className="lg:col-span-4 surface-card rounded-2xl p-4 space-y-3">
            <h2 className="text-sm font-bold text-slate-900 dark:text-white">Onboard Approved Supplier</h2>
            <input
              required
              value={supCode}
              onChange={(e) => setSupCode(e.target.value)}
              placeholder="Supplier Code (e.g. SUP-1004)"
              className="w-full h-9 rounded-xl border border-slate-200 dark:border-emerald-300/20 bg-white dark:bg-[#09201a] px-3 text-xs font-mono"
            />
            <input
              required
              value={supName}
              onChange={(e) => setSupName(e.target.value)}
              placeholder="Supplier Legal Name"
              className="w-full h-9 rounded-xl border border-slate-200 dark:border-emerald-300/20 bg-white dark:bg-[#09201a] px-3 text-xs"
            />
            <input
              type="email"
              value={supEmail}
              onChange={(e) => setSupEmail(e.target.value)}
              placeholder="Portal Email (optional)"
              className="w-full h-9 rounded-xl border border-slate-200 dark:border-emerald-300/20 bg-white dark:bg-[#09201a] px-3 text-xs"
            />
            <button
              type="submit"
              className="w-full rounded-xl bg-indigo-600 dark:bg-emerald-600 py-2 text-xs font-semibold text-white"
            >
              Add Supplier & Generate Portal Key
            </button>
          </form>

          <section className="lg:col-span-8 surface-card rounded-2xl p-4">
            <h2 className="text-sm font-bold text-slate-900 dark:text-white mb-3">
              Approved Vendor Directory ({data?.suppliers.length || 0})
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {(data?.suppliers || []).map((s) => (
                <div key={s.supplier_no} className="rounded-xl border border-slate-200 dark:border-emerald-300/15 p-3">
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-xs font-bold text-indigo-600 dark:text-emerald-300">{s.supplier_code}</span>
                    <span className="inline-flex items-center gap-1 text-xs font-semibold text-amber-600 dark:text-amber-300">
                      <Star className="h-3 w-3 fill-current" />
                      {s.rating.toFixed(2)}
                    </span>
                  </div>
                  <div className="text-sm font-bold text-slate-900 dark:text-white mt-0.5">{s.supplier_name}</div>
                  <div className="text-[11px] text-slate-500 dark:text-emerald-200/65 mt-1">
                    {s.category || "General"} · Terms: {s.payment_terms || "Net 30"}
                  </div>
                  <div className="text-[10.5px] font-mono text-slate-400 mt-1">
                    Portal Key: {s.portal_access_code}
                  </div>
                </div>
              ))}
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
