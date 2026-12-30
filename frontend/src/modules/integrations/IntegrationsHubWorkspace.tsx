"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  CheckCircle2,
  CreditCard,
  Globe,
  Play,
  Plug,
  Plus,
  RefreshCw,
  ShoppingBag,
  Trash2,
  Truck,
  Webhook,
} from "lucide-react";
import { apiRequest } from "@/lib/api";
import { useToast } from "@/providers/ToastProvider";

interface ConnectorItem {
  connector_no: number;
  connector_key: string;
  name: string;
  category: "PAYMENT" | "ECOMMERCE" | "COURIER" | string;
  provider: string;
  environment: "sandbox" | "production";
  endpoint_url?: string | null;
  config: Record<string, unknown>;
  is_connected: boolean;
  health_status: string;
  last_sync_at?: string | null;
  total_synced_count: number;
}

interface WebhookItem {
  webhook_no: number;
  name: string;
  target_url: string;
  signing_secret_preview: string;
  events: string[];
  is_enabled: boolean;
  last_status_code?: number | null;
  last_triggered_at?: string | null;
  failure_count: number;
}

interface DeliveryItem {
  delivery_no: number;
  webhook_no: number;
  event_type: string;
  signature_header?: string | null;
  http_status?: number | null;
  delivery_status: string;
  latency_ms?: number | null;
  response_body?: string | null;
  created_at?: string | null;
}

interface SyncTxn {
  sync_txn_no: number;
  category: string;
  provider: string;
  external_ref: string;
  customer_or_party?: string | null;
  channel_label?: string | null;
  amount: number;
  currency_code: string;
  status: string;
  tracking_code?: string | null;
  created_at?: string | null;
}

interface IntegrationsOverview {
  kpis: {
    total_connectors: number;
    connected_connectors: number;
    active_webhooks: number;
    total_synced_events: number;
  };
  supported_events: string[];
  connectors: ConnectorItem[];
  webhooks: WebhookItem[];
  deliveries: DeliveryItem[];
  transactions: SyncTxn[];
}

export default function IntegrationsHubWorkspace() {
  const { toast } = useToast();
  const [data, setData] = useState<IntegrationsOverview | null>(null);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<"ALL" | "PAYMENT" | "ECOMMERCE" | "COURIER" | "WEBHOOKS">("ALL");
  const [busyId, setBusyId] = useState<number | null>(null);

  // New Webhook Form
  const [whName, setWhName] = useState("");
  const [whUrl, setWhUrl] = useState("https://hooks.example.com/novaerp");
  const [whEvents, setWhEvents] = useState<string[]>(["pos.sale.completed", "order.synced", "invoice.matched"]);

  const loadOverview = useCallback(async () => {
    try {
      const res = await apiRequest<IntegrationsOverview>("/integrations/overview");
      setData(res);
    } catch (err) {
      toast({
        title: "Failed to load Integrations Hub",
        description: err instanceof Error ? err.message : "Could not fetch connectors",
        variant: "error",
      });
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    loadOverview();
  }, [loadOverview]);

  const handleToggleConnect = async (c: ConnectorItem) => {
    setBusyId(c.connector_no);
    try {
      await apiRequest(`/integrations/connectors/${c.connector_no}`, {
        method: "PUT",
        body: JSON.stringify({
          is_connected: !c.is_connected,
          environment: c.environment,
          endpoint_url: c.endpoint_url,
          config: c.config,
        }),
      });
      toast({
        title: !c.is_connected ? `${c.name} connected` : `${c.name} disconnected`,
        variant: "success",
      });
      await loadOverview();
    } catch {
      toast({ title: "Could not update connector", variant: "error" });
    } finally {
      setBusyId(null);
    }
  };

  const handleSyncConnector = async (c: ConnectorItem) => {
    setBusyId(c.connector_no);
    try {
      const res = await apiRequest<{
        synced_transaction: { external_ref: string; amount: number; currency_code: string };
        webhooks_dispatched: number;
      }>(`/integrations/connectors/${c.connector_no}/sync`, { method: "POST" });
      toast({
        title: `${c.name} synced`,
        description: `Ref ${res.synced_transaction.external_ref} (${res.synced_transaction.currency_code} ${res.synced_transaction.amount.toLocaleString()}) · ${res.webhooks_dispatched} webhook(s) notified`,
        variant: "success",
      });
      await loadOverview();
    } catch {
      toast({ title: "Sync failed", variant: "error" });
    } finally {
      setBusyId(null);
    }
  };

  const handleCreateWebhook = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!whName.trim() || !whUrl.trim()) return;
    try {
      const created = await apiRequest<{ name: string; signing_secret: string }>("/integrations/webhooks", {
        method: "POST",
        body: JSON.stringify({ name: whName, target_url: whUrl, events: whEvents, is_enabled: true }),
      });
      setWhName("");
      toast({
        title: `Webhook "${created.name}" created`,
        description: `HMAC Secret: ${created.signing_secret.slice(0, 14)}...`,
        variant: "success",
      });
      await loadOverview();
    } catch (err) {
      toast({
        title: "Could not create webhook",
        description: err instanceof Error ? err.message : "Validation error",
        variant: "error",
      });
    }
  };

  const handleTestWebhook = async (webhookNo: number) => {
    try {
      const res = await apiRequest<{ deliveries: DeliveryItem[] }>(
        `/integrations/webhooks/${webhookNo}/test`,
        {
          method: "POST",
          body: JSON.stringify({ event_type: "order.synced", live_http: false }),
        }
      );
      const d = res.deliveries[0];
      toast({
        title: "HMAC-SHA256 Webhook Dispatched",
        description: d ? `Status ${d.http_status} (${d.delivery_status}) · Sig ${d.signature_header?.slice(0, 22)}...` : "Delivered",
        variant: "success",
      });
      await loadOverview();
    } catch {
      toast({ title: "Webhook test failed", variant: "error" });
    }
  };

  const handleDeleteWebhook = async (webhookNo: number) => {
    try {
      await apiRequest(`/integrations/webhooks/${webhookNo}`, { method: "DELETE" });
      toast({ title: "Webhook removed", variant: "info" });
      await loadOverview();
    } catch {
      toast({ title: "Delete failed", variant: "error" });
    }
  };

  const filteredConnectors = (data?.connectors || []).filter(
    (c) => tab === "ALL" || c.category === tab
  );

  const categoryIcon = (cat: string) => {
    if (cat === "PAYMENT") return CreditCard;
    if (cat === "COURIER") return Truck;
    return ShoppingBag;
  };

  return (
    <div className="space-y-4">
      {/* Hero */}
      <section className="surface-card rounded-2xl p-5 overflow-hidden">
        <div className="top-sheen" />
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex items-start gap-3.5">
            <span className="h-12 w-12 rounded-2xl bg-gradient-to-br from-sky-600 to-indigo-600 dark:from-[#006A4E] dark:to-teal-500 text-white flex items-center justify-center shadow-sm shrink-0">
              <Plug className="h-6 w-6" />
            </span>
            <div>
              <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-950 dark:text-white">
                Omnichannel Connectors & Webhook Hub
              </h1>
              <p className="text-[13px] text-slate-500 dark:text-emerald-100/65 mt-1">
                Connect Bangladesh & Global Payment Gateways (SSLCommerz, bKash, Nagad, Stripe), E-Commerce (Shopify, WooCommerce), Courier APIs (Pathao, Steadfast, RedX) & HMAC-SHA256 Webhooks.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={loadOverview}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-emerald-300/20 px-3 py-2 text-xs font-semibold text-slate-700 dark:text-emerald-100"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Refresh
          </button>
        </div>
      </section>

      {/* KPI Strip */}
      {data && (
        <section className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          {[
            { label: "Total Connectors", val: data.kpis.total_connectors },
            { label: "Live Connected", val: data.kpis.connected_connectors },
            { label: "Active Webhooks", val: data.kpis.active_webhooks },
            { label: "Synced Events", val: data.kpis.total_synced_events },
          ].map((k) => (
            <div key={k.label} className="surface-card rounded-2xl p-4">
              <div className="text-[11px] font-semibold uppercase text-slate-400">{k.label}</div>
              <div className="text-2xl font-bold text-slate-950 dark:text-white mt-1 tabular-nums">{k.val}</div>
            </div>
          ))}
        </section>
      )}

      {/* Filter Tabs */}
      <div className="flex flex-wrap gap-1.5">
        {(
          [
            { id: "ALL", label: "All Connectors" },
            { id: "PAYMENT", label: "Payment Gateways" },
            { id: "ECOMMERCE", label: "E-Commerce" },
            { id: "COURIER", label: "Courier APIs" },
            { id: "WEBHOOKS", label: "HMAC Webhooks" },
          ] as const
        ).map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={`rounded-xl px-3.5 py-2 text-xs font-semibold border transition ${
              tab === t.id
                ? "bg-indigo-600 dark:bg-emerald-600 border-indigo-600 dark:border-emerald-500 text-white"
                : "surface-card border-slate-200 dark:border-emerald-300/15 text-slate-600 dark:text-emerald-200"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="surface-card rounded-2xl p-8 text-center text-xs text-slate-400">
          Loading omnichannel connectors...
        </div>
      ) : tab !== "WEBHOOKS" ? (
        <>
          <section className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3.5">
            {filteredConnectors.map((c) => {
              const Icon = categoryIcon(c.category);
              const busy = busyId === c.connector_no;
              return (
                <div key={c.connector_no} className="surface-card rounded-2xl p-4 flex flex-col justify-between gap-3">
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2.5">
                        <span className="h-10 w-10 rounded-xl bg-indigo-50 dark:bg-emerald-500/15 border border-indigo-200/80 dark:border-emerald-400/25 flex items-center justify-center text-indigo-600 dark:text-emerald-300">
                          <Icon className="h-5 w-5" />
                        </span>
                        <div>
                          <div className="text-sm font-bold text-slate-950 dark:text-white">{c.name}</div>
                          <div className="text-[11px] font-mono text-slate-400">
                            {c.category} · {c.environment}
                          </div>
                        </div>
                      </div>
                      <span
                        className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold border ${
                          c.is_connected
                            ? "bg-emerald-50 dark:bg-emerald-500/15 border-emerald-200 dark:border-emerald-400/30 text-emerald-700 dark:text-emerald-300"
                            : "bg-slate-100 dark:bg-emerald-300/10 border-slate-200 dark:border-emerald-300/15 text-slate-500 dark:text-emerald-200/60"
                        }`}
                      >
                        <CheckCircle2 className="h-3 w-3" />
                        {c.is_connected ? "CONNECTED" : "IDLE"}
                      </span>
                    </div>
                    <div className="mt-3 text-[11px] text-slate-500 dark:text-emerald-200/65 flex items-center gap-1.5 truncate">
                      <Globe className="h-3 w-3 shrink-0" />
                      <span className="truncate font-mono">{c.endpoint_url}</span>
                    </div>
                    <div className="mt-2 text-[11px] text-slate-500 dark:text-emerald-200/70">
                      Synced Records: <strong className="text-slate-900 dark:text-white">{c.total_synced_count}</strong>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 pt-2 border-t border-slate-200/70 dark:border-emerald-300/10">
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => handleToggleConnect(c)}
                      className={`flex-1 rounded-xl py-1.5 text-xs font-semibold border transition ${
                        c.is_connected
                          ? "border-slate-200 dark:border-emerald-300/20 text-slate-600 dark:text-emerald-200 hover:bg-slate-50 dark:hover:bg-emerald-300/10"
                          : "bg-indigo-600 dark:bg-emerald-600 border-transparent text-white hover:opacity-95"
                      }`}
                    >
                      {c.is_connected ? "Disconnect" : "Connect"}
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => handleSyncConnector(c)}
                      className="inline-flex items-center gap-1 rounded-xl bg-emerald-50 dark:bg-emerald-500/15 border border-emerald-200 dark:border-emerald-400/30 px-3 py-1.5 text-xs font-semibold text-emerald-700 dark:text-emerald-300 hover:bg-emerald-100"
                    >
                      <RefreshCw className={`h-3 w-3 ${busy ? "animate-spin" : ""}`} />
                      Sync Now
                    </button>
                  </div>
                </div>
              );
            })}
          </section>

          {/* Live Synced Transactions Feed */}
          {data && data.transactions.length > 0 && (
            <section className="surface-card rounded-2xl p-4 space-y-3">
              <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                Live Synced Omnichannel Transactions ({data.transactions.length})
              </h2>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="text-[10.5px] uppercase text-slate-400 border-b border-slate-200 dark:border-emerald-300/15">
                    <tr>
                      <th className="py-2 pr-3">Reference</th>
                      <th className="py-2 pr-3">Channel</th>
                      <th className="py-2 pr-3">Customer / Party</th>
                      <th className="py-2 pr-3 text-right">Amount</th>
                      <th className="py-2 pr-3">Tracking</th>
                      <th className="py-2">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200/60 dark:divide-emerald-300/10">
                    {data.transactions.slice(0, 12).map((tx) => (
                      <tr key={tx.sync_txn_no}>
                        <td className="py-2.5 pr-3 font-mono font-semibold text-slate-900 dark:text-white">{tx.external_ref}</td>
                        <td className="py-2.5 pr-3">{tx.channel_label || tx.provider}</td>
                        <td className="py-2.5 pr-3 text-slate-600 dark:text-emerald-100/80">{tx.customer_or_party}</td>
                        <td className="py-2.5 pr-3 text-right font-mono font-semibold">
                          {tx.currency_code} {tx.amount.toLocaleString()}
                        </td>
                        <td className="py-2.5 pr-3 font-mono text-[11px] text-slate-400">{tx.tracking_code || "—"}</td>
                        <td className="py-2.5">
                          <span className="rounded-full bg-emerald-50 dark:bg-emerald-500/15 border border-emerald-200 dark:border-emerald-400/30 px-2 py-0.5 text-[10px] font-bold text-emerald-700 dark:text-emerald-300">
                            {tx.status}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          )}
        </>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          {/* Create Webhook */}
          <form onSubmit={handleCreateWebhook} className="lg:col-span-5 surface-card rounded-2xl p-4 space-y-3">
            <h2 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <Webhook className="h-4 w-4 text-indigo-500 dark:text-emerald-300" />
              Register Outbound HMAC Webhook
            </h2>
            <div className="space-y-1">
              <label className="text-[11px] font-semibold text-slate-500">Webhook Name</label>
              <input
                required
                value={whName}
                onChange={(e) => setWhName(e.target.value)}
                placeholder="e.g. ERP Order Sync Receiver"
                className="w-full h-9 rounded-xl border border-slate-200 dark:border-emerald-300/20 bg-white dark:bg-[#09201a] px-3 text-xs"
              />
            </div>
            <div className="space-y-1">
              <label className="text-[11px] font-semibold text-slate-500">Target HTTPS Endpoint</label>
              <input
                required
                value={whUrl}
                onChange={(e) => setWhUrl(e.target.value)}
                placeholder="https://api.partner.com/webhooks/novaerp"
                className="w-full h-9 rounded-xl border border-slate-200 dark:border-emerald-300/20 bg-white dark:bg-[#09201a] px-3 text-xs font-mono"
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-[11px] font-semibold text-slate-500">Subscribed Events</label>
              <div className="flex flex-wrap gap-1.5">
                {(data?.supported_events || []).map((ev) => {
                  const active = whEvents.includes(ev);
                  return (
                    <button
                      key={ev}
                      type="button"
                      onClick={() =>
                        setWhEvents((prev) =>
                          prev.includes(ev) ? prev.filter((x) => x !== ev) : [...prev, ev]
                        )
                      }
                      className={`rounded-lg px-2 py-1 text-[10.5px] font-mono border ${
                        active
                          ? "bg-indigo-600 dark:bg-emerald-600 text-white border-transparent"
                          : "border-slate-200 dark:border-emerald-300/20 text-slate-600 dark:text-emerald-200"
                      }`}
                    >
                      {ev}
                    </button>
                  );
                })}
              </div>
            </div>
            <button
              type="submit"
              className="w-full inline-flex items-center justify-center gap-1.5 rounded-xl bg-indigo-600 dark:bg-emerald-600 py-2 text-xs font-semibold text-white"
            >
              <Plus className="h-3.5 w-3.5" />
              Create Signed Webhook
            </button>
          </form>

          {/* Active Webhooks & Delivery Logs */}
          <div className="lg:col-span-7 space-y-4">
            <section className="surface-card rounded-2xl p-4 space-y-3">
              <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                Registered Webhooks ({data?.webhooks.length || 0})
              </h2>
              {data?.webhooks.length === 0 ? (
                <div className="text-xs text-slate-400">No webhooks registered yet. Create one on the left to test HMAC-SHA256 signing.</div>
              ) : (
                <div className="space-y-2">
                  {data?.webhooks.map((w) => (
                    <div
                      key={w.webhook_no}
                      className="rounded-xl border border-slate-200 dark:border-emerald-300/15 p-3 flex flex-wrap items-center justify-between gap-2"
                    >
                      <div>
                        <div className="text-xs font-bold text-slate-900 dark:text-white">{w.name}</div>
                        <div className="text-[11px] font-mono text-slate-400">{w.target_url}</div>
                        <div className="text-[10.5px] text-slate-500 mt-1">
                          Secret: <code>{w.signing_secret_preview}</code> · Events: {w.events.join(", ")}
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleTestWebhook(w.webhook_no)}
                          className="inline-flex items-center gap-1 rounded-lg bg-emerald-50 dark:bg-emerald-500/15 border border-emerald-200 dark:border-emerald-400/30 px-2.5 py-1 text-[11px] font-semibold text-emerald-700 dark:text-emerald-300"
                        >
                          <Play className="h-3 w-3" />
                          Test Ping
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteWebhook(w.webhook_no)}
                          className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-500/15"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>

            <section className="surface-card rounded-2xl p-4 space-y-2">
              <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                Recent HMAC Delivery Logs ({data?.deliveries.length || 0})
              </h2>
              <div className="space-y-1.5 max-h-60 overflow-y-auto">
                {(data?.deliveries || []).map((d) => (
                  <div
                    key={d.delivery_no}
                    className="rounded-xl border border-slate-200/70 dark:border-emerald-300/10 px-3 py-2 text-[11px] flex flex-wrap items-center justify-between gap-2"
                  >
                    <div>
                      <span className="font-mono font-bold text-indigo-600 dark:text-emerald-300">{d.event_type}</span>
                      <span className="ml-2 font-mono text-slate-400">{d.signature_header?.slice(0, 26)}...</span>
                    </div>
                    <span className="rounded-full bg-emerald-50 dark:bg-emerald-500/15 px-2 py-0.5 text-[10px] font-bold text-emerald-700 dark:text-emerald-300">
                      HTTP {d.http_status} · {d.delivery_status} · {d.latency_ms}ms
                    </span>
                  </div>
                ))}
              </div>
            </section>
          </div>
        </div>
      )}
    </div>
  );
}
