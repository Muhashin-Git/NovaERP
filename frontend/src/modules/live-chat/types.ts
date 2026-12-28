export type PresenceStatus = "online" | "away" | "busy" | "offline";

export interface ChatUser {
  user_no: number;
  full_name: string;
  email: string;
  role: string;
  avatar_url?: string | null;
  presence: PresenceStatus;
  member_role?: string;
  last_read_message_no?: number | null;
}

export interface OnlinePresenceUser {
  user_no: number;
  full_name: string;
  email: string;
  role: string;
  avatar_url?: string | null;
  status: Exclude<PresenceStatus, "offline">;
  connections: number;
}

export interface ChatAttachment {
  id: string;
  name: string;
  mime_type: string;
  size: number;
  url: string;
  is_image: boolean;
}

export interface ChatReaction {
  emoji: string;
  count: number;
  user_nos: number[];
  users: string[];
}

export interface ChatReplyPreview {
  message_no: number;
  sender_user_no: number;
  sender_name: string;
  body: string;
}

export interface ChatReadReceipt {
  user_no: number;
  full_name: string;
}

export interface ChatMessage {
  message_no: number;
  room_no: number;
  sender_user_no: number;
  sender: ChatUser;
  body: string;
  message_type: "text" | "system" | "file";
  reply_to_message_no?: number | null;
  reply_to?: ChatReplyPreview | null;
  is_pinned: boolean;
  is_edited: boolean;
  edited_at?: string | null;
  is_deleted: boolean;
  attachments: ChatAttachment[];
  reactions: ChatReaction[];
  mentions: number[];
  read_by: ChatReadReceipt[];
  created_at: string;
  client_temp_id?: string;
  pending?: boolean;
}

export interface ChatLastMessagePreview {
  message_no: number;
  body: string;
  message_type: string;
  sender_user_no: number;
  sender_name: string;
  created_at: string;
}

export interface ChatRoom {
  room_no: number;
  room_key: string;
  name: string;
  display_name: string;
  description: string;
  room_type: "channel" | "direct" | "support";
  is_private: boolean;
  is_muted: boolean;
  member_role: string;
  last_read_message_no?: number | null;
  member_count: number;
  members: ChatUser[];
  dm_peer?: ChatUser | null;
  unread_count: number;
  pinned_count: number;
  last_message?: ChatLastMessagePreview | null;
  last_message_at: string;
  created_at: string;
}

export interface ChatBootstrapResponse {
  rooms: ChatRoom[];
  users: ChatUser[];
  online_users: number;
  online_user_list: OnlinePresenceUser[];
  total_unread: number;
}

export interface ChatMessagesResponse {
  room_no: number;
  has_more: boolean;
  messages: ChatMessage[];
}

export interface ChatSearchResult {
  message_no: number;
  room_no: number;
  room_name: string;
  room_type: string;
  sender_user_no: number;
  sender_name: string;
  body: string;
  created_at: string;
}

export interface TypingUser {
  user_no: number;
  full_name: string;
  expiresAt: number;
}

export interface SendMessagePayload {
  body: string;
  message_type?: "text" | "file" | "system";
  reply_to_message_no?: number | null;
  attachments?: ChatAttachment[];
  mentions?: number[];
}
