"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  FileSearch,
  FileUp,
  RefreshCw,
  ShieldAlert,
  Sparkles,
  ThumbsDown,
  ThumbsUp,
} from "lucide-react";
import { apiRequest, getApiBaseUrl, getStoredToken } from "@/lib/api";
import { useToast } from "@/providers/ToastProvider";

interface PoLine {
  po_line_no: number;
  item_code: string | null;
  item_name: string;
  uom_code: string;
  ordered_qty: number;
  unit_price: number;
  line_total: number;
  grn_qa_passed_qty: number;
}

interface PurchaseOrderSummary {
  po_no: number;
  po_code: string;
  supplier_name: string;
  currency_code: string;
  subtotal_amount: number;
  tax_amount: number;
  total_amount: number;
  status: string;
  grn_no?: number | null;
  grn_code?: string | null;
  grn_qa_status?: string | null;
  lines: PoLine[];
}

interface LineComparison {
  item_code: string;
  item_name: string;
  po_qty: number;
  grn_qa_qty: number;
  invoiced_qty: number;
  po_unit_price: number;
  invoiced_unit_price: number;
  line_variance: number;
  status: string;
}

interface InvoiceMatch {
  match_no: number;
  invoice_number: string;
  po_no?: number | null;
  po_code?: string | null;
  grn_no?: number | null;
  grn_code?: string | null;
  supplier_name?: string | null;
  invoice_date?: string | null;
  currency_code: string;
  extracted_subtotal: number;
  extracted_tax: number;
  extracted_total: number;
  po_total: number;
  grn_total: number;
  variance_amount: number;
  variance_percent: number;
  ocr_confidence: number;
  ocr_engine: string;
  source_filename?: string | null;
  match_status: string;
  approval_status: string;
  discrepancies: Array<{ code: string; severity: string; item: string; message: string }>;
  line_comparison: LineComparison[];
  notes?: string | null;
  created_at?: string | null;
}

export default function InvoiceOcrMatchWorkspace() {
  const { toast } = useToast();

  const [purchaseOrders, setPurchaseOrders] = useState<PurchaseOrderSummary[]>([]);
  const [matches, setMatches] = useState<InvoiceMatch[]>([]);
  const [selectedMatch, setSelectedMatch] = useState<InvoiceMatch | null>(null);
  const [selectedPoNo, setSelectedPoNo] = useState<number | "">("");
  const [rawText, setRawText] = useState("");
  const [uploading, setUploading] = useState(false);
  const [deciding, setDeciding] = useState(false);
  const [loading, setLoading] = useState(true);

  const loadData = useCallback(async () => {
    try {
      const [poList, matchList] = await Promise.all([
        apiRequest<PurchaseOrderSummary[]>("/ai/invoice-ocr/purchase-orders"),
        apiRequest<InvoiceMatch[]>("/ai/invoice-ocr/matches"),
      ]);
      setPurchaseOrders(poList);
      setMatches(matchList);
      if (poList.length > 0 && selectedPoNo === "") {
        setSelectedPoNo(poList[0].po_no);
      }
      if (matchList.length > 0 && !selectedMatch) {
        setSelectedMatch(matchList[0]);
      }
    } catch (err) {
      toast({
        title: "Failed to load 3-Way Match data",
        description: err instanceof Error ? err.message : "Error fetching POs & matches",
        variant: "error",
      });
    } finally {
      setLoading(false);
    }
  }, [selectedMatch, selectedPoNo, toast]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const loadSampleInvoice = (mode: "clean" | "variance") => {
    const po = purchaseOrders.find((p) => p.po_no === selectedPoNo) || purchaseOrders[0];
    if (!po) return;
    const invNo = `INV-${mode === "clean" ? "OK" : "VAR"}-${Date.now().toString().slice(-5)}`;
    const lines = po.lines.map((ln, idx) => {
      const qty = mode === "clean" ? (ln.grn_qa_passed_qty || ln.ordered_qty) : ln.ordered_qty + (idx === 0 ? 2 : 0);
      const price = mode === "clean" ? ln.unit_price : Number((ln.unit_price * (idx === 0 ? 1.08 : 1)).toFixed(2));
      return `${ln.item_code || `ITM-${idx + 1}`} | ${ln.item_name} | ${qty} | ${price.toFixed(2)}`;
    });
    setRawText(
      [
        `INVOICE NO: ${invNo}`,
        `PO REF: ${po.po_code}`,
        `VENDOR: ${po.supplier_name}`,
        `DATE: ${new Date().toISOString().slice(0, 10)}`,
        `TAX: ${po.tax_amount.toFixed(2)}`,
        ...lines,
      ].join("\n")
    );
  };

  const handleAnalyzeText = async () => {
    if (!rawText.trim()) {
      toast({ title: "Paste invoice text or load a sample first", variant: "info" });
      return;
    }
    setUploading(true);
    try {
      const result = await apiRequest<InvoiceMatch>("/ai/invoice-ocr/analyze", {
        method: "POST",
        body: JSON.stringify({
          po_no: selectedPoNo || undefined,
          raw_text: rawText,
          source_filename: "pasted-ocr-invoice.txt",
        }),
      });
      setMatches((prev) => [result, ...prev]);
      setSelectedMatch(result);
      toast({
        title: `3-Way Match: ${result.match_status}`,
        description: `${result.invoice_number} extracted (${result.ocr_confidence}% confidence) · Variance $${result.variance_amount.toFixed(2)}`,
        variant: result.match_status === "MATCHED" ? "success" : "info",
      });
    } catch (err) {
      toast({
        title: "OCR analysis failed",
        description: err instanceof Error ? err.message : "Could not analyze invoice",
        variant: "error",
      });
    } finally {
      setUploading(false);
    }
  };

  const handleFileUpload = async (file: File | null) => {
    if (!file) return;
    setUploading(true);
    try {
      const form = new FormData();
      form.append("file", file);
      if (selectedPoNo) form.append("po_no", String(selectedPoNo));

      const token = getStoredToken();
      const resp = await fetch(`${getApiBaseUrl()}/ai/invoice-ocr/upload`, {
        method: "POST",
        headers: token ? { Authorization: `Bearer ${token}` } : undefined,
        body: form,
      });
      if (!resp.ok) {
        const errBody = await resp.json().catch(() => ({}));
        throw new Error(errBody.detail || `Upload failed (${resp.status})`);
      }
      const result = (await resp.json()) as InvoiceMatch;
      setMatches((prev) => [result, ...prev]);
      setSelectedMatch(result);
      toast({
        title: `Uploaded & Matched: ${result.invoice_number}`,
        description: `Status: ${result.match_status} · Confidence ${result.ocr_confidence}%`,
        variant: result.match_status === "MATCHED" ? "success" : "info",
      });
    } catch (err) {
      toast({
        title: "Invoice upload failed",
        description: err instanceof Error ? err.message : "Upload error",
        variant: "error",
      });
    } finally {
      setUploading(false);
    }
  };

  const handleDecision = async (decision: "APPROVED" | "DISPUTED") => {
    if (!selectedMatch || deciding) return;
    setDeciding(true);
    try {
      const updated = await apiRequest<InvoiceMatch>(
        `/ai/invoice-ocr/matches/${selectedMatch.match_no}/decide`,
        {
          method: "POST",
          body: JSON.stringify({
            decision,
            notes: decision === "APPROVED" ? "Approved after AI 3-Way Match verification." : "Flagged variance for supplier credit note.",
          }),
        }
      );
      setMatches((prev) => prev.map((m) => (m.match_no === updated.match_no ? updated : m)));
      setSelectedMatch(updated);
      toast({
        title: `Invoice ${decision}`,
        description: `${updated.invoice_number} marked as ${decision} with immutable audit log.`,
        variant: decision === "APPROVED" ? "success" : "info",
      });
    } catch (err) {
      toast({
        title: "Action failed",
        description: err instanceof Error ? err.message : "Could not update match",
        variant: "error",
      });
    } finally {
      setDeciding(false);
    }
  };

  const statusBadge = (st: string) => {
    if (st === "MATCHED" || st === "APPROVED") {
      return "bg-emerald-50 dark:bg-emerald-500/15 border-emerald-200 dark:border-emerald-400/30 text-emerald-700 dark:text-emerald-300";
    }
    if (st === "VARIANCE_WARNING") {
      return "bg-amber-50 dark:bg-amber-500/15 border-amber-200 dark:border-amber-400/30 text-amber-700 dark:text-amber-300";
    }
    return "bg-rose-50 dark:bg-rose-500/15 border-rose-200 dark:border-rose-400/30 text-rose-700 dark:text-rose-300";
  };

  return (
    <div className="space-y-4">
      {/* Header */}
      <section className="surface-card rounded-2xl p-5 overflow-hidden">
        <div className="top-sheen" />
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex items-start gap-3.5">
            <span className="h-12 w-12 rounded-2xl bg-gradient-to-br from-amber-500 to-orange-600 dark:from-[#006A4E] dark:to-teal-500 text-white flex items-center justify-center shadow-sm shrink-0">
              <FileSearch className="h-6 w-6" />
            </span>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-xl font-bold tracking-tight text-slate-950 dark:text-white">
                  AI Invoice OCR & Automated 3-Way Match
                </h1>
                <span className="inline-flex items-center gap-1 rounded-full bg-indigo-50 dark:bg-emerald-500/15 border border-indigo-200 dark:border-emerald-400/30 px-2.5 py-0.5 text-[10.5px] font-semibold text-indigo-700 dark:text-emerald-300">
                  <Sparkles className="h-3 w-3" />
                  PO ↔ GRN/QA ↔ Invoice
                </span>
              </div>
              <p className="text-[12.5px] text-slate-500 dark:text-emerald-100/65 mt-1">
                Upload supplier invoices (PDF, Image, TXT, JSON) to auto-extract line items, detect QA shortages or price overbilling, and approve directly to ledger.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={loadData}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-emerald-300/20 px-3 py-2 text-xs font-semibold text-slate-700 dark:text-emerald-100 hover:bg-slate-50 dark:hover:bg-emerald-300/10"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Refresh
          </button>
        </div>
      </section>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
        {/* Left: OCR Upload & Scanner */}
        <section className="xl:col-span-5 surface-card rounded-2xl p-4 space-y-3.5">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-slate-900 dark:text-white">
              1. Scan / Upload Supplier Invoice
            </h2>
            <span className="text-[11px] text-slate-400">{purchaseOrders.length} POs ready</span>
          </div>

          <div className="space-y-1.5">
            <label className="text-[11px] font-semibold text-slate-600 dark:text-emerald-200/75">
              Target Purchase Order (Auto-detects from OCR if left blank)
            </label>
            <select
              value={selectedPoNo}
              onChange={(e) => setSelectedPoNo(e.target.value ? Number(e.target.value) : "")}
              className="w-full h-9 rounded-xl border border-slate-200 dark:border-emerald-300/20 bg-white dark:bg-[#09201a] px-3 text-xs font-medium text-slate-800 dark:text-emerald-50"
            >
              {purchaseOrders.map((po) => (
                <option key={po.po_no} value={po.po_no}>
                  {po.po_code} · {po.supplier_name} (${po.total_amount.toFixed(2)}) · GRN: {po.grn_code || "None"} ({po.grn_qa_status || "—"})
                </option>
              ))}
            </select>
          </div>

          {/* Drag/Drop File Upload */}
          <label className="flex flex-col items-center justify-center rounded-2xl border-2 border-dashed border-indigo-200/90 dark:border-emerald-400/25 bg-indigo-50/40 dark:bg-emerald-500/[0.04] hover:bg-indigo-50/80 dark:hover:bg-emerald-500/[0.08] p-5 cursor-pointer transition text-center">
            <FileUp className="h-6 w-6 text-indigo-600 dark:text-emerald-300 mb-1.5" />
            <span className="text-xs font-semibold text-slate-800 dark:text-emerald-50">
              Click to upload Invoice (PDF, PNG, JPG, TXT, JSON)
            </span>
            <span className="text-[11px] text-slate-500 dark:text-emerald-200/60 mt-0.5">
              Max 10 MB · Vision LLM + Deterministic Multi-Format OCR
            </span>
            <input
              type="file"
              accept=".pdf,.png,.jpg,.jpeg,.webp,.txt,.json,.csv"
              className="hidden"
              onChange={(e) => handleFileUpload(e.target.files?.[0] || null)}
            />
          </label>

          {/* Sample & Text OCR Box */}
          <div className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-[11px] font-semibold text-slate-600 dark:text-emerald-200/75">
                Or Paste OCR Text / Test with Instant Sample
              </span>
              <div className="flex gap-1.5">
                <button
                  type="button"
                  onClick={() => loadSampleInvoice("clean")}
                  className="rounded-lg bg-emerald-50 dark:bg-emerald-500/15 border border-emerald-200 dark:border-emerald-400/30 px-2 py-1 text-[10.5px] font-semibold text-emerald-700 dark:text-emerald-300"
                >
                  Load Clean Sample
                </button>
                <button
                  type="button"
                  onClick={() => loadSampleInvoice("variance")}
                  className="rounded-lg bg-amber-50 dark:bg-amber-500/15 border border-amber-200 dark:border-amber-400/30 px-2 py-1 text-[10.5px] font-semibold text-amber-700 dark:text-amber-300"
                >
                  Load Over-Billed Sample
                </button>
              </div>
            </div>
            <textarea
              rows={6}
              value={rawText}
              onChange={(e) => setRawText(e.target.value)}
              placeholder={"INVOICE NO: INV-2026-901\nPO REF: PO-2026-0412\nITM-TP80 | 80mm Thermal POS Receipt Rolls | 100 | 36.00"}
              className="w-full rounded-xl border border-slate-200 dark:border-emerald-300/20 bg-white dark:bg-[#09201a] p-3 font-mono text-[11.5px] text-slate-800 dark:text-emerald-50 focus:outline-none focus:border-indigo-400"
            />
            <button
              type="button"
              onClick={handleAnalyzeText}
              disabled={uploading}
              className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-b from-indigo-600 to-indigo-700 hover:from-indigo-500 hover:to-indigo-600 dark:from-emerald-500 dark:to-[#006A4E] py-2.5 text-xs font-semibold text-white shadow-sm disabled:opacity-50"
            >
              <Sparkles className={`h-3.5 w-3.5 ${uploading ? "animate-spin" : ""}`} />
              {uploading ? "Extracting & Running 3-Way Match..." : "Run AI OCR & 3-Way Match"}
            </button>
          </div>

          {/* Match History List */}
          <div className="pt-2 border-t border-slate-200/80 dark:border-emerald-300/15 space-y-1.5">
            <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
              Recent 3-Way Matches ({matches.length})
            </div>
            <div className="max-h-56 overflow-y-auto space-y-1.5">
              {loading ? (
                <div className="text-xs text-slate-400 py-2">Loading matches...</div>
              ) : (
                matches.map((m) => (
                  <button
                    key={m.match_no}
                    type="button"
                    onClick={() => setSelectedMatch(m)}
                    className={`w-full text-left rounded-xl p-2.5 border transition ${
                      selectedMatch?.match_no === m.match_no
                        ? "bg-indigo-50/80 dark:bg-emerald-500/15 border-indigo-300 dark:border-emerald-400/40"
                        : "border-slate-200/70 dark:border-emerald-300/10 hover:bg-slate-50 dark:hover:bg-emerald-300/[0.05]"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-slate-900 dark:text-white">{m.invoice_number}</span>
                      <span className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold ${statusBadge(m.match_status)}`}>
                        {m.match_status}
                      </span>
                    </div>
                    <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-emerald-200/65 mt-1">
                      <span className="truncate">{m.po_code || "No PO"} · {m.supplier_name}</span>
                      <span className="font-mono font-semibold">${m.extracted_total.toFixed(2)}</span>
                    </div>
                  </button>
                ))
              )}
            </div>
          </div>
        </section>

        {/* Right: 3-Way Comparison Inspector */}
        <section className="xl:col-span-7 surface-card rounded-2xl p-4 sm:p-5 space-y-4">
          {!selectedMatch ? (
            <div className="h-96 flex flex-col items-center justify-center text-slate-400 text-xs">
              Select or scan an invoice to inspect PO ↔ GRN ↔ Invoice 3-Way Match details.
            </div>
          ) : (
            <>
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-base font-bold text-slate-950 dark:text-white">
                      {selectedMatch.invoice_number}
                    </h2>
                    <span className={`rounded-full border px-2.5 py-0.5 text-[10.5px] font-bold ${statusBadge(selectedMatch.match_status)}`}>
                      {selectedMatch.match_status}
                    </span>
                    <span className="rounded-full bg-slate-100 dark:bg-emerald-300/10 px-2.5 py-0.5 text-[10.5px] font-mono text-slate-600 dark:text-emerald-200">
                      OCR {selectedMatch.ocr_confidence.toFixed(1)}% · {selectedMatch.ocr_engine}
                    </span>
                  </div>
                  <p className="text-xs text-slate-500 dark:text-emerald-200/65 mt-1">
                    Supplier: <strong>{selectedMatch.supplier_name}</strong> · PO: <code>{selectedMatch.po_code || "—"}</code> · GRN: <code>{selectedMatch.grn_code || "—"}</code>
                  </p>
                </div>

                {selectedMatch.approval_status === "PENDING" && (
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={deciding}
                      onClick={() => handleDecision("DISPUTED")}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 dark:border-rose-400/35 bg-rose-50 dark:bg-rose-500/15 px-3 py-2 text-xs font-semibold text-rose-700 dark:text-rose-200 hover:bg-rose-100"
                    >
                      <ThumbsDown className="h-3.5 w-3.5" />
                      Dispute
                    </button>
                    <button
                      type="button"
                      disabled={deciding}
                      onClick={() => handleDecision("APPROVED")}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 px-3.5 py-2 text-xs font-semibold text-white shadow-xs"
                    >
                      <ThumbsUp className="h-3.5 w-3.5" />
                      Approve Invoice
                    </button>
                  </div>
                )}
              </div>

              {/* 4 Financial KPI Boxes */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                <div className="rounded-xl border border-slate-200/80 dark:border-emerald-300/15 p-3">
                  <div className="text-[10.5px] text-slate-400 uppercase font-semibold">PO Total</div>
                  <div className="text-base font-bold text-slate-900 dark:text-white mt-0.5 tabular-nums">
                    ${selectedMatch.po_total.toFixed(2)}
                  </div>
                </div>
                <div className="rounded-xl border border-slate-200/80 dark:border-emerald-300/15 p-3">
                  <div className="text-[10.5px] text-slate-400 uppercase font-semibold">GRN QA Value</div>
                  <div className="text-base font-bold text-slate-900 dark:text-white mt-0.5 tabular-nums">
                    ${selectedMatch.grn_total.toFixed(2)}
                  </div>
                </div>
                <div className="rounded-xl border border-slate-200/80 dark:border-emerald-300/15 p-3">
                  <div className="text-[10.5px] text-slate-400 uppercase font-semibold">Invoiced Total</div>
                  <div className="text-base font-bold text-indigo-700 dark:text-emerald-300 mt-0.5 tabular-nums">
                    ${selectedMatch.extracted_total.toFixed(2)}
                  </div>
                </div>
                <div className="rounded-xl border border-slate-200/80 dark:border-emerald-300/15 p-3">
                  <div className="text-[10.5px] text-slate-400 uppercase font-semibold">3-Way Variance</div>
                  <div
                    className={`text-base font-bold mt-0.5 tabular-nums ${
                      Math.abs(selectedMatch.variance_amount) <= 0.01
                        ? "text-emerald-600 dark:text-emerald-300"
                        : "text-rose-600 dark:text-rose-300"
                    }`}
                  >
                    {selectedMatch.variance_amount >= 0 ? "+" : ""}${selectedMatch.variance_amount.toFixed(2)} ({selectedMatch.variance_percent.toFixed(1)}%)
                  </div>
                </div>
              </div>

              {/* Discrepancy Alerts */}
              {selectedMatch.discrepancies.length > 0 ? (
                <div className="rounded-xl border border-rose-200 dark:border-rose-400/30 bg-rose-50/70 dark:bg-rose-500/10 p-3 space-y-1.5">
                  <div className="flex items-center gap-1.5 text-xs font-bold text-rose-800 dark:text-rose-200">
                    <ShieldAlert className="h-4 w-4" />
                    AI Detected {selectedMatch.discrepancies.length} Discrepancy Flag(s)
                  </div>
                  {selectedMatch.discrepancies.map((d, i) => (
                    <div key={i} className="text-xs text-rose-700 dark:text-rose-200/90 flex items-start gap-2">
                      <AlertTriangle className="h-3.5 w-3.5 shrink-0 mt-0.5" />
                      <span>
                        <strong>[{d.code}] {d.item}:</strong> {d.message}
                      </span>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="rounded-xl border border-emerald-200 dark:border-emerald-400/30 bg-emerald-50/70 dark:bg-emerald-500/10 p-3 flex items-center gap-2 text-xs font-semibold text-emerald-800 dark:text-emerald-200">
                  <CheckCircle2 className="h-4 w-4" />
                  Perfect 3-Way Match: Invoice quantities and unit prices match PO & QA-passed GRN within tolerance.
                </div>
              )}

              {/* Line-by-Line Comparison Table */}
              <div className="overflow-x-auto rounded-xl border border-slate-200/85 dark:border-emerald-300/15">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 dark:bg-emerald-300/[0.06] text-[10.5px] uppercase text-slate-500 dark:text-emerald-200/65">
                    <tr>
                      <th className="px-3 py-2.5">Item</th>
                      <th className="px-3 py-2.5 text-right">PO Qty</th>
                      <th className="px-3 py-2.5 text-right">GRN QA</th>
                      <th className="px-3 py-2.5 text-right">Inv Qty</th>
                      <th className="px-3 py-2.5 text-right">PO Rate</th>
                      <th className="px-3 py-2.5 text-right">Inv Rate</th>
                      <th className="px-3 py-2.5 text-right">Variance</th>
                      <th className="px-3 py-2.5">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200/70 dark:divide-emerald-300/10">
                    {selectedMatch.line_comparison.map((ln, idx) => (
                      <tr key={idx} className="hover:bg-slate-50/70 dark:hover:bg-emerald-300/[0.03]">
                        <td className="px-3 py-2.5">
                          <div className="font-semibold text-slate-900 dark:text-emerald-50">{ln.item_name}</div>
                          <div className="text-[10.5px] font-mono text-slate-400">{ln.item_code}</div>
                        </td>
                        <td className="px-3 py-2.5 text-right tabular-nums">{ln.po_qty}</td>
                        <td className="px-3 py-2.5 text-right tabular-nums font-semibold text-emerald-700 dark:text-emerald-300">
                          {ln.grn_qa_qty}
                        </td>
                        <td className="px-3 py-2.5 text-right tabular-nums font-semibold">{ln.invoiced_qty}</td>
                        <td className="px-3 py-2.5 text-right tabular-nums">${ln.po_unit_price.toFixed(2)}</td>
                        <td className="px-3 py-2.5 text-right tabular-nums">${ln.invoiced_unit_price.toFixed(2)}</td>
                        <td
                          className={`px-3 py-2.5 text-right tabular-nums font-semibold ${
                            Math.abs(ln.line_variance) <= 0.01 ? "text-emerald-600" : "text-rose-600"
                          }`}
                        >
                          {ln.line_variance >= 0 ? "+" : ""}${ln.line_variance.toFixed(2)}
                        </td>
                        <td className="px-3 py-2.5">
                          <span className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold ${statusBadge(ln.status)}`}>
                            {ln.status}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </section>
      </div>
    </div>
  );
}
