import { apiRequest, getStoredToken } from "@/lib/api";
import type {
  ChatAttachment,
  ChatBootstrapResponse,
  ChatMessage,
  ChatMessagesResponse,
  ChatRoom,
  ChatSearchResult,
  SendMessagePayload,
} from "./types";

const API_BASE = (
  process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000/api/v1"
).replace(/\/+$/, "");

const API_ORIGIN = API_BASE.replace(/\/api\/v1$/, "");

/**
 * Resolves a backend-signed attachment URL (HMAC-SHA256 exp/sig) without appending any Bearer JWT.
 */
export function buildChatAttachmentUrl(url: string): string {
  if (url.startsWith("http://") || url.startsWith("https://")) return url;
  return `${API_ORIGIN}${url.startsWith("/") ? "" : "/"}${url}`;
}

export function fetchChatBootstrap(): Promise<ChatBootstrapResponse> {
  return apiRequest<ChatBootstrapResponse>("/chat/bootstrap");
}

export function fetchRoomMessages(
  roomNo: number,
  params?: { before?: number; limit?: number; search?: string; pinned?: boolean }
): Promise<ChatMessagesResponse> {
  const qs = new URLSearchParams();
  if (params?.before) qs.set("before", String(params.before));
  if (params?.limit) qs.set("limit", String(params.limit));
  if (params?.search) qs.set("search", params.search);
  if (params?.pinned) qs.set("pinned", "true");
  const suffix = qs.toString() ? `?${qs.toString()}` : "";
  return apiRequest<ChatMessagesResponse>(`/chat/rooms/${roomNo}/messages${suffix}`);
}

export function createChatChannel(payload: {
  name: string;
  description?: string;
  room_type?: "channel" | "support";
  is_private?: boolean;
  member_user_nos?: number[];
}): Promise<ChatRoom> {
  return apiRequest<ChatRoom>("/chat/rooms", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export function createOrGetDirectRoom(targetUserNo: number): Promise<ChatRoom> {
  return apiRequest<ChatRoom>("/chat/rooms/direct", {
    method: "POST",
    body: JSON.stringify({ target_user_no: targetUserNo }),
  });
}

export function updateChatRoom(
  roomNo: number,
  payload: { name?: string; description?: string }
): Promise<ChatRoom> {
  return apiRequest<ChatRoom>(`/chat/rooms/${roomNo}`, {
    method: "PATCH",
    body: JSON.stringify(payload),
  });
}

export function addChatRoomMembers(roomNo: number, userNos: number[]): Promise<ChatRoom> {
  return apiRequest<ChatRoom>(`/chat/rooms/${roomNo}/members`, {
    method: "POST",
    body: JSON.stringify({ user_nos: userNos }),
  });
}

export function toggleChatRoomMute(
  roomNo: number
): Promise<{ room_no: number; is_muted: boolean }> {
  return apiRequest<{ room_no: number; is_muted: boolean }>(`/chat/rooms/${roomNo}/mute`, {
    method: "POST",
  });
}

export function sendChatMessageRest(
  roomNo: number,
  payload: SendMessagePayload & { client_temp_id?: string }
): Promise<ChatMessage> {
  return apiRequest<ChatMessage>(`/chat/rooms/${roomNo}/messages`, {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export function editChatMessageRest(messageNo: number, body: string): Promise<ChatMessage> {
  return apiRequest<ChatMessage>(`/chat/messages/${messageNo}`, {
    method: "PATCH",
    body: JSON.stringify({ body }),
  });
}

export function deleteChatMessageRest(messageNo: number): Promise<ChatMessage> {
  return apiRequest<ChatMessage>(`/chat/messages/${messageNo}`, {
    method: "DELETE",
  });
}

export function toggleChatReactionRest(
  messageNo: number,
  emoji: string
): Promise<ChatMessage> {
  return apiRequest<ChatMessage>(`/chat/messages/${messageNo}/reactions`, {
    method: "POST",
    body: JSON.stringify({ emoji }),
  });
}

export function toggleChatPinRest(messageNo: number): Promise<ChatMessage> {
  return apiRequest<ChatMessage>(`/chat/messages/${messageNo}/pin`, {
    method: "POST",
  });
}

export function markChatRoomReadRest(
  roomNo: number,
  lastReadMessageNo?: number
): Promise<{ room_no: number; last_read_message_no: number | null }> {
  return apiRequest<{ room_no: number; last_read_message_no: number | null }>(
    `/chat/rooms/${roomNo}/read`,
    {
      method: "POST",
      body: JSON.stringify({ last_read_message_no: lastReadMessageNo ?? null }),
    }
  );
}

export async function searchChatMessages(query: string): Promise<ChatSearchResult[]> {
  const res = await apiRequest<{ results: ChatSearchResult[] }>(
    `/chat/search?q=${encodeURIComponent(query)}`
  );
  return res.results || [];
}

export async function uploadChatAttachment(file: File): Promise<ChatAttachment> {
  const token = getStoredToken();
  const formData = new FormData();
  formData.append("file", file);

  const res = await fetch(`${API_BASE}/chat/attachments`, {
    method: "POST",
    headers: token ? { Authorization: `Bearer ${token}` } : {},
    body: formData,
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.detail || "Failed to upload attachment.");
  }
  return data as ChatAttachment;
}
