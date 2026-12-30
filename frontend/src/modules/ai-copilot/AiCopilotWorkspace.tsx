"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  ArrowUpRight,
  Bot,
  CheckCircle2,
  Cpu,
  FileSearch,
  Globe,
  MessageSquarePlus,
  Send,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Wrench,
} from "lucide-react";
import { apiRequest } from "@/lib/api";
import { useToast } from "@/providers/ToastProvider";

interface ToolExecution {
  tool_name: string;
  permission_checked: string;
  allowed: boolean;
  summary: string;
  records_count: number;
}

interface SuggestedAction {
  label: string;
  href?: string | null;
  prompt?: string | null;
  kind: string;
}

interface CopilotMessage {
  message_no: number;
  session_no: number;
  role: string;
  content: string;
  provider?: string | null;
  model_name?: string | null;
  tool_calls: ToolExecution[];
  citations: Array<{ source: string; detail: string }>;
  suggested_actions: SuggestedAction[];
  rbac_scope: {
    roles?: string[];
    is_superuser?: boolean;
  };
  latency_ms?: number | null;
  created_at?: string | null;
}

interface CopilotSession {
  session_no: number;
  title: string;
  provider: string;
  model_name: string;
  language_pref: string;
  last_message_at?: string | null;
  message_count: number;
}

interface AiStatus {
  mode: string;
  provider: string;
  model: string;
  llm_configured: boolean;
  rbac_enforced: boolean;
  supported_languages: string[];
}

const QUICK_PROMPTS = [
  {
    label: "Live Workspace KPI Summary",
    prompt: "Give me a live workspace summary across inventory, POS sales, open RFQs, invoice matches, and connectors.",
  },
  {
    label: "বাংলায় ERP রিপোর্ট",
    prompt: "আমার NovaERP ওয়ার্কস্পেসের লাইভ স্ট্যাটাস, স্টক ক্যাটালগ এবং কানেক্টরের সারসংক্ষেপ বাংলায় দাও।",
  },
  {
    label: "Inspect AI 3-Way Invoice Variances",
    prompt: "Show procurement POs, vendor portal RFQs, and AI 3-way invoice match variances.",
  },
  {
    label: "POS Offline Sync & Revenue",
    prompt: "Analyze POS sales revenue and offline-synced receipts.",
  },
  {
    label: "Omnichannel Connectors Health",
    prompt: "Check payment gateways (bKash, SSLCommerz, Stripe), Shopify e-commerce, and courier connectors status.",
  },
  {
    label: "Security Posture & RBAC Scope",
    prompt: "Summarize my security posture, trusted devices, active roles, and open security alerts.",
  },
];

export default function AiCopilotWorkspace() {
  const { toast } = useToast();
  const scrollRef = useRef<HTMLDivElement | null>(null);

  const [aiStatus, setAiStatus] = useState<AiStatus | null>(null);
  const [sessions, setSessions] = useState<CopilotSession[]>([]);
  const [activeSessionNo, setActiveSessionNo] = useState<number | null>(null);
  const [messages, setMessages] = useState<CopilotMessage[]>([]);
  const [prompt, setPrompt] = useState("");
  const [language, setLanguage] = useState<"auto" | "en" | "bn">("auto");
  const [sending, setSending] = useState(false);
  const [loading, setLoading] = useState(true);

  const loadSessionsAndStatus = useCallback(async () => {
    try {
      const [st, sessList] = await Promise.all([
        apiRequest<AiStatus>("/ai/status"),
        apiRequest<CopilotSession[]>("/ai/copilot/sessions"),
      ]);
      setAiStatus(st);
      setSessions(sessList);
      if (sessList.length > 0 && activeSessionNo === null) {
        const first = sessList[0].session_no;
        setActiveSessionNo(first);
        const msgs = await apiRequest<CopilotMessage[]>(`/ai/copilot/sessions/${first}/messages`);
        setMessages(msgs);
      }
    } catch (err) {
      toast({
        title: "Failed to initialize Nova Copilot",
        description: err instanceof Error ? err.message : "Unable to load copilot sessions",
        variant: "error",
      });
    } finally {
      setLoading(false);
    }
  }, [activeSessionNo, toast]);

  useEffect(() => {
    loadSessionsAndStatus();
  }, [loadSessionsAndStatus]);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, sending]);

  const handleSelectSession = async (sessionNo: number) => {
    setActiveSessionNo(sessionNo);
    try {
      const msgs = await apiRequest<CopilotMessage[]>(`/ai/copilot/sessions/${sessionNo}/messages`);
      setMessages(msgs);
    } catch {
      toast({ title: "Could not load session history", variant: "error" });
    }
  };

  const handleNewSession = async () => {
    try {
      const created = await apiRequest<CopilotSession>("/ai/copilot/sessions", {
        method: "POST",
        body: JSON.stringify({ title: "New ERP Copilot Thread", language_pref: language }),
      });
      setSessions((prev) => [created, ...prev]);
      setActiveSessionNo(created.session_no);
      setMessages([]);
    } catch {
      toast({ title: "Could not create session", variant: "error" });
    }
  };

  const handleSend = async (overridePrompt?: string) => {
    const text = (overridePrompt ?? prompt).trim();
    if (!text || sending) return;

    setSending(true);
    if (!overridePrompt) setPrompt("");

    try {
      const res = await apiRequest<{
        session: CopilotSession;
        user_message: CopilotMessage;
        assistant_message: CopilotMessage;
        ai_status: AiStatus;
      }>("/ai/copilot/chat", {
        method: "POST",
        body: JSON.stringify({
          session_no: activeSessionNo,
          prompt: text,
          language,
        }),
      });
      setAiStatus(res.ai_status);
      setActiveSessionNo(res.session.session_no);
      setSessions((prev) => {
        const filtered = prev.filter((s) => s.session_no !== res.session.session_no);
        return [res.session, ...filtered];
      });
      setMessages((prev) => [...prev, res.user_message, res.assistant_message]);
    } catch (err) {
      toast({
        title: "Copilot request failed",
        description: err instanceof Error ? err.message : "Please try again",
        variant: "error",
      });
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="space-y-4">
      {/* Executive Hero Header */}
      <section className="surface-card rounded-2xl p-5 overflow-hidden">
        <div className="top-sheen" />
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex items-start gap-3.5">
            <span className="h-12 w-12 rounded-2xl bg-gradient-to-br from-indigo-600 via-violet-600 to-sky-500 dark:from-[#006A4E] dark:via-emerald-500 dark:to-teal-400 text-white flex items-center justify-center shadow-md shrink-0">
              <Sparkles className="h-6 w-6" />
            </span>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-950 dark:text-white">
                  Nova AI Copilot
                </h1>
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 dark:bg-emerald-500/15 border border-emerald-200/80 dark:border-emerald-400/25 px-2.5 py-0.5 text-[10.5px] font-semibold text-emerald-700 dark:text-emerald-300">
                  <ShieldCheck className="h-3 w-3" />
                  RBAC & ABAC Enforced
                </span>
                {aiStatus && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-indigo-50 dark:bg-teal-500/15 border border-indigo-200/80 dark:border-teal-400/25 px-2.5 py-0.5 text-[10.5px] font-semibold text-indigo-700 dark:text-teal-300">
                    <Cpu className="h-3 w-3" />
                    {aiStatus.llm_configured ? `${aiStatus.provider} · ${aiStatus.model}` : "Grounded ERP Agent v3"}
                  </span>
                )}
              </div>
              <p className="text-[13px] text-slate-500 dark:text-emerald-100/65 mt-1">
                Ask live questions in English or বাংলা across Inventory, POS, Procurement, AI 3-Way Matches, Omnichannel Connectors & Security — every tool call honors your exact permissions.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <div className="inline-flex items-center gap-1 rounded-xl border border-slate-200/85 dark:border-emerald-300/[0.14] bg-slate-50/90 dark:bg-emerald-300/[0.05] p-1">
              <Globe className="h-3.5 w-3.5 text-slate-400 ml-1.5" />
              {(["auto", "en", "bn"] as const).map((code) => (
                <button
                  key={code}
                  type="button"
                  onClick={() => setLanguage(code)}
                  className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold transition ${
                    language === code
                      ? "bg-white dark:bg-[#0e2d24] text-slate-900 dark:text-emerald-50 shadow-xs"
                      : "text-slate-500 dark:text-emerald-200/60 hover:text-slate-800 dark:hover:text-emerald-100"
                  }`}
                >
                  {code === "auto" ? "Auto" : code === "en" ? "EN" : "বাংলা"}
                </button>
              ))}
            </div>

            <Link
              href="/procurement/forms/transaction/invoice-entry"
              className="inline-flex items-center gap-1.5 rounded-xl border border-indigo-200/85 dark:border-emerald-400/30 bg-indigo-50/85 dark:bg-emerald-500/15 hover:bg-indigo-100 dark:hover:bg-emerald-500/25 px-3 py-2 text-xs font-semibold text-indigo-700 dark:text-emerald-200 transition"
            >
              <FileSearch className="h-3.5 w-3.5" />
              AI Invoice OCR & 3-Way Match
            </Link>
          </div>
        </div>
      </section>

      {/* Main Split Workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Left: Sessions Sidebar */}
        <aside className="lg:col-span-3 surface-card rounded-2xl p-3.5 flex flex-col gap-3 max-h-[650px]">
          <button
            type="button"
            onClick={handleNewSession}
            className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-b from-indigo-600 to-indigo-700 hover:from-indigo-500 hover:to-indigo-600 dark:from-emerald-500 dark:to-[#006A4E] px-3 py-2.5 text-xs font-semibold text-white shadow-sm transition"
          >
            <MessageSquarePlus className="h-4 w-4" />
            New Copilot Thread
          </button>

          <div className="text-[10.5px] font-bold uppercase tracking-wider text-slate-400 dark:text-emerald-200/50 px-1">
            Recent Threads ({sessions.length})
          </div>

          <div className="flex-1 overflow-y-auto space-y-1.5 pr-0.5">
            {loading ? (
              <div className="text-xs text-slate-400 p-2">Loading threads...</div>
            ) : sessions.length === 0 ? (
              <div className="text-xs text-slate-400 dark:text-emerald-200/50 p-2 rounded-xl border border-dashed border-slate-200 dark:border-emerald-300/15">
                Start your first RBAC-aware ERP query on the right.
              </div>
            ) : (
              sessions.map((sess) => {
                const active = sess.session_no === activeSessionNo;
                return (
                  <button
                    key={sess.session_no}
                    type="button"
                    onClick={() => handleSelectSession(sess.session_no)}
                    className={`w-full text-left rounded-xl px-3 py-2.5 border transition ${
                      active
                        ? "bg-indigo-50/90 dark:bg-emerald-500/15 border-indigo-200 dark:border-emerald-400/35 text-indigo-950 dark:text-emerald-50"
                        : "bg-transparent border-transparent hover:bg-slate-50 dark:hover:bg-emerald-300/[0.06] text-slate-700 dark:text-emerald-100/80"
                    }`}
                  >
                    <div className="text-xs font-semibold truncate">{sess.title}</div>
                    <div className="flex items-center justify-between mt-1 text-[10px] text-slate-400 dark:text-emerald-200/50">
                      <span>{sess.model_name}</span>
                      <span>{sess.message_count} msgs</span>
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </aside>

        {/* Right: Chat Canvas */}
        <section className="lg:col-span-9 surface-card rounded-2xl flex flex-col h-[650px] overflow-hidden">
          <div ref={scrollRef} className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4">
            {messages.length === 0 ? (
              <div className="h-full flex flex-col items-center justify-center text-center max-w-2xl mx-auto py-8">
                <span className="h-14 w-14 rounded-2xl bg-indigo-50 dark:bg-emerald-500/15 border border-indigo-200/80 dark:border-emerald-400/30 flex items-center justify-center text-indigo-600 dark:text-emerald-300 mb-3">
                  <Bot className="h-7 w-7" />
                </span>
                <h2 className="text-base font-bold text-slate-900 dark:text-white">
                  What would you like Nova Copilot to analyze?
                </h2>
                <p className="text-xs text-slate-500 dark:text-emerald-200/65 mt-1 mb-5">
                  Every query runs live PostgreSQL ERP tools gated by your RBAC/ABAC permissions and logs a full tool audit trace.
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 w-full">
                  {QUICK_PROMPTS.map((q) => (
                    <button
                      key={q.label}
                      type="button"
                      onClick={() => handleSend(q.prompt)}
                      className="text-left rounded-xl border border-slate-200/85 dark:border-emerald-300/[0.14] bg-slate-50/75 dark:bg-emerald-300/[0.04] hover:border-indigo-300 dark:hover:border-emerald-400/40 p-3 transition"
                    >
                      <div className="text-xs font-semibold text-slate-800 dark:text-emerald-50">{q.label}</div>
                      <div className="text-[11px] text-slate-500 dark:text-emerald-200/60 line-clamp-1 mt-0.5">
                        {q.prompt}
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              messages.map((msg) => {
                const isUser = msg.role === "user";
                return (
                  <div
                    key={msg.message_no}
                    className={`flex flex-col ${isUser ? "items-end" : "items-start"}`}
                  >
                    <div
                      className={`max-w-[90%] sm:max-w-[82%] rounded-2xl px-4 py-3 text-[13px] leading-relaxed whitespace-pre-wrap ${
                        isUser
                          ? "bg-indigo-600 dark:bg-emerald-600 text-white shadow-xs"
                          : "bg-slate-50 dark:bg-[#0c261f] border border-slate-200/85 dark:border-emerald-300/[0.14] text-slate-800 dark:text-emerald-50"
                      }`}
                    >
                      {msg.content}

                      {/* Tool Execution Audit Badges */}
                      {!isUser && msg.tool_calls && msg.tool_calls.length > 0 && (
                        <div className="mt-3 pt-2.5 border-t border-slate-200/75 dark:border-emerald-300/[0.12] space-y-1.5">
                          <div className="flex items-center gap-1.5 text-[10.5px] font-bold uppercase tracking-wider text-slate-400 dark:text-emerald-200/55">
                            <Wrench className="h-3 w-3" />
                            RBAC-Gated Live ERP Tool Calls
                            {msg.latency_ms !== null && msg.latency_ms !== undefined && (
                              <span className="ml-auto font-mono font-normal">{msg.latency_ms}ms</span>
                            )}
                          </div>
                          <div className="flex flex-wrap gap-1.5">
                            {msg.tool_calls.map((tc, i) => (
                              <span
                                key={`${tc.tool_name}-${i}`}
                                title={`${tc.permission_checked}: ${tc.summary}`}
                                className={`inline-flex items-center gap-1 rounded-lg px-2 py-0.5 text-[10.5px] font-medium border ${
                                  tc.allowed
                                    ? "bg-emerald-50 dark:bg-emerald-500/15 border-emerald-200 dark:border-emerald-400/25 text-emerald-700 dark:text-emerald-300"
                                    : "bg-amber-50 dark:bg-amber-500/15 border-amber-200 dark:border-amber-400/25 text-amber-700 dark:text-amber-300"
                                }`}
                              >
                                {tc.allowed ? (
                                  <CheckCircle2 className="h-3 w-3" />
                                ) : (
                                  <ShieldAlert className="h-3 w-3" />
                                )}
                                {tc.tool_name} ({tc.records_count})
                              </span>
                            ))}
                          </div>
                        </div>
                      )}

                      {/* Deep-Link Suggested Actions */}
                      {!isUser && msg.suggested_actions && msg.suggested_actions.length > 0 && (
                        <div className="mt-2.5 flex flex-wrap gap-1.5">
                          {msg.suggested_actions.map((act, idx) =>
                            act.href ? (
                              <Link
                                key={`${act.label}-${idx}`}
                                href={act.href}
                                className="inline-flex items-center gap-1 rounded-lg bg-white dark:bg-emerald-500/15 border border-slate-200 dark:border-emerald-400/30 hover:border-indigo-400 dark:hover:border-emerald-300 px-2.5 py-1 text-[11px] font-semibold text-indigo-700 dark:text-emerald-200 transition"
                              >
                                {act.label}
                                <ArrowUpRight className="h-3 w-3" />
                              </Link>
                            ) : null
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                );
              })
            )}

            {sending && (
              <div className="inline-flex items-center gap-2 rounded-2xl bg-slate-50 dark:bg-[#0c261f] border border-slate-200/80 dark:border-emerald-300/[0.14] px-4 py-2.5 text-xs text-slate-500 dark:text-emerald-200/75">
                <Sparkles className="h-3.5 w-3.5 animate-spin text-indigo-500 dark:text-emerald-400" />
                Running authorized PostgreSQL ERP tools...
              </div>
            )}
          </div>

          {/* Composer */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleSend();
            }}
            className="border-t border-slate-200/80 dark:border-emerald-300/[0.12] p-3.5 bg-slate-50/70 dark:bg-[#071b16]/80"
          >
            <div className="flex items-center gap-2">
              <input
                type="text"
                value={prompt}
                onChange={(e) => setPrompt(e.target.value)}
                placeholder="Ask Nova Copilot in English or বাংলা (e.g. 'Check invoice variances' or 'স্টক ও সেলস রিপোর্ট দাও')..."
                className="flex-1 h-10 rounded-xl border border-slate-200 dark:border-emerald-300/[0.16] bg-white dark:bg-[#0a221c] px-3.5 text-xs text-slate-900 dark:text-emerald-50 placeholder:text-slate-400 focus:border-indigo-400 dark:focus:border-emerald-400 focus:outline-none"
              />
              <button
                type="submit"
                disabled={sending || !prompt.trim()}
                className="h-10 inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 dark:bg-emerald-600 dark:hover:bg-emerald-500 px-4 text-xs font-semibold text-white transition disabled:opacity-50"
              >
                <Send className="h-3.5 w-3.5" />
                Send
              </button>
            </div>
          </form>
        </section>
      </div>
    </div>
  );
}
