import { apiRequest } from "@/lib/api";

const API_BASE = (
  process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000/api/v1"
).replace(/\/+$/, "");

const EXPLICIT_WS_URL = (process.env.NEXT_PUBLIC_WS_URL || "").trim().replace(/\/+$/, "");

/**
 * Requests a short-lived, single-use WebSocket handshake ticket over HTTPS/Bearer
 * so long-lived access JWTs are never exposed in WebSocket URLs or proxy logs.
 */
export async function requestWebSocketTicket(): Promise<string> {
  const res = await apiRequest<{ ticket: string; expires_in_seconds: number }>("/ws/ticket", {
    method: "POST",
  });
  return res.ticket;
}

/**
 * Resolves the authenticated WebSocket URL using a single-use handshake ticket,
 * converting http:// -> ws:// and https:// -> wss:// automatically.
 */
export function buildWebSocketUrl(ticket: string): string {
  const baseWs = EXPLICIT_WS_URL
    ? EXPLICIT_WS_URL
    : `${API_BASE.replace(/^http/i, "ws")}/ws`;
  const separator = baseWs.includes("?") ? "&" : "?";
  return `${baseWs}${separator}ticket=${encodeURIComponent(ticket)}`;
}
