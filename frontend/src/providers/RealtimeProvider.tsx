"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { usePathname } from "next/navigation";
import { apiRequest, getStoredToken } from "@/lib/api";
import { buildWebSocketUrl, requestWebSocketTicket } from "@/lib/ws";
import {
  addChatRoomMembers,
  createChatChannel,
  createOrGetDirectRoom,
  deleteChatMessageRest,
  editChatMessageRest,
  fetchChatBootstrap,
  fetchRoomMessages,
  markChatRoomReadRest,
  sendChatMessageRest,
  toggleChatPinRest,
  toggleChatReactionRest,
  toggleChatRoomMute,
  updateChatRoom,
} from "@/modules/live-chat/api";
import type {
  ChatMessage,
  ChatRoom,
  ChatUser,
  OnlinePresenceUser,
  PresenceStatus,
  SendMessagePayload,
  TypingUser,
} from "@/modules/live-chat/types";
import { useToast } from "@/providers/ToastProvider";
import type { UserProfile } from "@/types";

export interface LiveNotification {
  id: string;
  company_no: number;
  target_user_no?: number | null;
  title: string;
  message: string;
  category: string;
  severity: "info" | "success" | "warning" | "error";
  href: string;
  actor_email?: string;
  read_by: number[];
  created_at: string;
}

export type WebSocketStatus = "connecting" | "connected" | "disconnected";

interface RealtimeContextValue {
  user: UserProfile | null;
  status: WebSocketStatus;
  connected: boolean;
  onlineUsers: number;
  onlineUserList: OnlinePresenceUser[];
  myPresence: Exclude<PresenceStatus, "offline">;
  setMyPresence: (status: Exclude<PresenceStatus, "offline">) => void;

  notifications: LiveNotification[];
  unreadNotifCount: number;
  sendingTest: boolean;
  markNotifRead: (notificationId: string) => void;
  markAllNotifsRead: () => void;
  sendTestAlert: () => Promise<void>;

  rooms: ChatRoom[];
  companyUsers: ChatUser[];
  activeRoomNo: number | null;
  setActiveRoomNo: (roomNo: number | null) => void;
  selectRoom: (roomNo: number) => void;
  messagesByRoom: Record<number, ChatMessage[]>;
  hasMoreByRoom: Record<number, boolean>;
  typingByRoom: Record<number, TypingUser[]>;
  loadingRooms: boolean;
  loadingMessagesRoom: number | null;
  totalChatUnread: number;
  dockOpen: boolean;
  setDockOpen: React.Dispatch<React.SetStateAction<boolean>>;
  toggleDock: () => void;
  soundEnabled: boolean;
  setSoundEnabled: (enabled: boolean) => void;

  refreshChat: () => Promise<void>;
  loadRoomMessages: (roomNo: number, opts?: { before?: number; force?: boolean }) => Promise<void>;
  sendMessage: (roomNo: number, payload: SendMessagePayload) => Promise<void>;
  editMessage: (messageNo: number, body: string) => Promise<void>;
  deleteMessage: (messageNo: number) => Promise<void>;
  toggleReaction: (messageNo: number, emoji: string) => Promise<void>;
  togglePin: (messageNo: number) => Promise<void>;
  sendTyping: (roomNo: number, isTyping: boolean) => void;
  markRoomRead: (roomNo: number, lastMessageNo?: number) => void;
  createChannel: (payload: {
    name: string;
    description?: string;
    room_type?: "channel" | "support";
    is_private?: boolean;
    member_user_nos?: number[];
  }) => Promise<ChatRoom>;
  openDirectChat: (targetUserNo: number) => Promise<ChatRoom>;
  updateRoomDetails: (
    roomNo: number,
    payload: { name?: string; description?: string }
  ) => Promise<ChatRoom>;
  addMembersToRoom: (roomNo: number, userNos: number[]) => Promise<ChatRoom>;
  toggleMuteRoom: (roomNo: number) => Promise<void>;
}

const RealtimeContext = createContext<RealtimeContextValue | null>(null);

const SOUND_STORAGE_KEY = "novaerp_chat_sound";

function playSubtleChime() {
  if (typeof window === "undefined") return;
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(660, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(880, ctx.currentTime + 0.08);
    gain.gain.setValueAtTime(0.04, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.22);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.23);
    setTimeout(() => {
      ctx.close().catch(() => {});
    }, 350);
  } catch {
    // Browser autoplay policies may block sound before a user gesture
  }
}

export function RealtimeProvider({
  user,
  children,
}: {
  user: UserProfile | null;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const { toast } = useToast();

  const [status, setStatus] = useState<WebSocketStatus>("disconnected");
  const [onlineUsers, setOnlineUsers] = useState(0);
  const [onlineUserList, setOnlineUserList] = useState<OnlinePresenceUser[]>([]);
  const [myPresence, setMyPresenceState] = useState<Exclude<PresenceStatus, "offline">>("online");

  const [notifications, setNotifications] = useState<LiveNotification[]>([]);
  const [sendingTest, setSendingTest] = useState(false);

  const [rooms, setRooms] = useState<ChatRoom[]>([]);
  const [companyUsers, setCompanyUsers] = useState<ChatUser[]>([]);
  const [activeRoomNo, setActiveRoomNo] = useState<number | null>(null);
  const [messagesByRoom, setMessagesByRoom] = useState<Record<number, ChatMessage[]>>({});
  const [hasMoreByRoom, setHasMoreByRoom] = useState<Record<number, boolean>>({});
  const [typingByRoom, setTypingByRoom] = useState<Record<number, TypingUser[]>>({});
  const [loadingRooms, setLoadingRooms] = useState(false);
  const [loadingMessagesRoom, setLoadingMessagesRoom] = useState<number | null>(null);
  const [dockOpen, setDockOpen] = useState(false);
  const [soundEnabled, setSoundEnabledState] = useState(true);

  const socketRef = useRef<WebSocket | null>(null);
  const reconnectTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const heartbeatTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const retryCountRef = useRef(0);

  const activeRoomRef = useRef<number | null>(null);
  const dockOpenRef = useRef(false);
  const pathnameRef = useRef(pathname);
  const soundEnabledRef = useRef(soundEnabled);
  const roomsRef = useRef<ChatRoom[]>([]);
  const userRef = useRef<UserProfile | null>(user);

  useEffect(() => {
    activeRoomRef.current = activeRoomNo;
  }, [activeRoomNo]);

  useEffect(() => {
    dockOpenRef.current = dockOpen;
  }, [dockOpen]);

  useEffect(() => {
    pathnameRef.current = pathname;
  }, [pathname]);

  useEffect(() => {
    soundEnabledRef.current = soundEnabled;
  }, [soundEnabled]);

  useEffect(() => {
    roomsRef.current = rooms;
  }, [rooms]);

  useEffect(() => {
    userRef.current = user;
  }, [user]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    if (localStorage.getItem(SOUND_STORAGE_KEY) === "0") {
      setSoundEnabledState(false);
    }
  }, []);

  const setSoundEnabled = useCallback((enabled: boolean) => {
    setSoundEnabledState(enabled);
    if (typeof window !== "undefined") {
      localStorage.setItem(SOUND_STORAGE_KEY, enabled ? "1" : "0");
    }
  }, []);

  const sendWsFrame = useCallback((payload: Record<string, unknown>): boolean => {
    if (socketRef.current?.readyState === WebSocket.OPEN) {
      socketRef.current.send(JSON.stringify(payload));
      return true;
    }
    return false;
  }, []);

  useEffect(() => {
    const timer = setInterval(() => {
      const now = Date.now();
      setTypingByRoom((prev) => {
        let changed = false;
        const next: Record<number, TypingUser[]> = {};
        for (const [key, list] of Object.entries(prev)) {
          const filtered = list.filter((t) => t.expiresAt > now);
          if (filtered.length !== list.length) changed = true;
          if (filtered.length > 0) next[Number(key)] = filtered;
        }
        return changed ? next : prev;
      });
    }, 1200);
    return () => clearInterval(timer);
  }, []);

  const applyPresenceList = useCallback((list: OnlinePresenceUser[]) => {
    setOnlineUserList(list);
    setOnlineUsers(list.length);
    const presenceById = new Map<number, PresenceStatus>(
      list.map((u) => [u.user_no, u.status])
    );
    setCompanyUsers((prev) =>
      prev.map((u) => ({
        ...u,
        presence: u.role === "bot" ? "online" : presenceById.get(u.user_no) ?? "offline",
      }))
    );
    setRooms((prev) =>
      prev.map((room) => ({
        ...room,
        dm_peer: room.dm_peer
          ? {
              ...room.dm_peer,
              presence:
                room.dm_peer.role === "bot"
                  ? "online"
                  : presenceById.get(room.dm_peer.user_no) ?? "offline",
            }
          : room.dm_peer,
        members: room.members.map((m) => ({
          ...m,
          presence: m.role === "bot" ? "online" : presenceById.get(m.user_no) ?? "offline",
        })),
      }))
    );
  }, []);

  const refreshChat = useCallback(async () => {
    if (!user?.user_no) return;
    setLoadingRooms(true);
    try {
      const data = await fetchChatBootstrap();
      setRooms(data.rooms);
      setCompanyUsers(data.users);
      if (Array.isArray(data.online_user_list)) {
        applyPresenceList(data.online_user_list);
      }
      setActiveRoomNo((prev) => {
        if (prev && data.rooms.some((r) => r.room_no === prev)) return prev;
        return data.rooms[0]?.room_no ?? null;
      });
    } catch {
      // Quietly handle transient bootstrap errors
    } finally {
      setLoadingRooms(false);
    }
  }, [applyPresenceList, user?.user_no]);

  useEffect(() => {
    if (!user?.user_no) {
      setRooms([]);
      setCompanyUsers([]);
      setActiveRoomNo(null);
      setMessagesByRoom({});
      return;
    }
    void refreshChat();
  }, [refreshChat, user?.user_no]);

  const markRoomRead = useCallback(
    (roomNo: number, lastMessageNo?: number) => {
      if (!userRef.current?.user_no) return;
      setRooms((prev) =>
        prev.map((r) =>
          r.room_no === roomNo
            ? {
                ...r,
                unread_count: 0,
                last_read_message_no:
                  lastMessageNo ?? r.last_message?.message_no ?? r.last_read_message_no,
              }
            : r
        )
      );
      const sent = sendWsFrame({
        type: "chat:read",
        room_no: roomNo,
        last_read_message_no: lastMessageNo ?? null,
      });
      if (!sent) {
        void markChatRoomReadRest(roomNo, lastMessageNo).catch(() => {});
      }
    },
    [sendWsFrame]
  );

  const loadRoomMessages = useCallback(
    async (roomNo: number, opts?: { before?: number; force?: boolean }) => {
      if (!roomNo) return;
      setLoadingMessagesRoom(roomNo);
      try {
        const res = await fetchRoomMessages(roomNo, { before: opts?.before, limit: 50 });
        setMessagesByRoom((prev) => {
          const existing = prev[roomNo] || [];
          if (opts?.before) {
            const existingIds = new Set(existing.map((m) => m.message_no));
            const older = res.messages.filter((m) => !existingIds.has(m.message_no));
            return { ...prev, [roomNo]: [...older, ...existing] };
          }
          return { ...prev, [roomNo]: res.messages };
        });
        setHasMoreByRoom((prev) => ({ ...prev, [roomNo]: res.has_more }));
        const latest = res.messages[res.messages.length - 1];
        if (!opts?.before && latest) {
          markRoomRead(roomNo, latest.message_no);
        }
      } catch (err: unknown) {
        toast({
          title: "Unable to load messages",
          description: err instanceof Error ? err.message : "Please try again.",
          variant: "error",
        });
      } finally {
        setLoadingMessagesRoom((cur) => (cur === roomNo ? null : cur));
      }
    },
    [markRoomRead, toast]
  );

  const selectRoom = useCallback(
    (roomNo: number) => {
      setActiveRoomNo(roomNo);
      if (!messagesByRoom[roomNo]) {
        void loadRoomMessages(roomNo);
      } else {
        const list = messagesByRoom[roomNo];
        markRoomRead(roomNo, list[list.length - 1]?.message_no);
      }
    },
    [loadRoomMessages, markRoomRead, messagesByRoom]
  );

  const handleIncomingChatMessage = useCallback(
    (incoming: ChatMessage) => {
      const currentUser = userRef.current;
      const isMine = currentUser?.user_no === incoming.sender_user_no;
      const isViewingRoom =
        activeRoomRef.current === incoming.room_no &&
        (pathnameRef.current.startsWith("/chat") || dockOpenRef.current);

      setMessagesByRoom((prev) => {
        const list = prev[incoming.room_no] || [];
        const withoutOptimistic = incoming.client_temp_id
          ? list.filter((m) => m.client_temp_id !== incoming.client_temp_id)
          : list;
        const alreadyExists = withoutOptimistic.some(
          (m) => m.message_no === incoming.message_no
        );
        const nextList = alreadyExists
          ? withoutOptimistic.map((m) => (m.message_no === incoming.message_no ? incoming : m))
          : [...withoutOptimistic, incoming];
        return { ...prev, [incoming.room_no]: nextList };
      });

      setTypingByRoom((prev) => {
        const list = prev[incoming.room_no];
        if (!list) return prev;
        return {
          ...prev,
          [incoming.room_no]: list.filter((t) => t.user_no !== incoming.sender_user_no),
        };
      });

      let foundRoom = false;
      let targetRoom: ChatRoom | undefined;
      setRooms((prev) => {
        const updated = prev.map((room) => {
          if (room.room_no !== incoming.room_no) return room;
          foundRoom = true;
          targetRoom = room;
          const shouldIncrementUnread = !isMine && !isViewingRoom && !incoming.is_deleted;
          return {
            ...room,
            unread_count: shouldIncrementUnread ? room.unread_count + 1 : 0,
            last_message_at: incoming.created_at,
            last_message: {
              message_no: incoming.message_no,
              body: incoming.body || (incoming.attachments.length ? "Sent an attachment" : ""),
              message_type: incoming.message_type,
              sender_user_no: incoming.sender_user_no,
              sender_name: incoming.sender.full_name,
              created_at: incoming.created_at,
            },
          };
        });
        return updated.sort((a, b) =>
          (b.last_message_at || "").localeCompare(a.last_message_at || "")
        );
      });

      if (!foundRoom) void refreshChat();
      if (isViewingRoom && !isMine) markRoomRead(incoming.room_no, incoming.message_no);

      if (!isMine && !isViewingRoom && !incoming.is_deleted) {
        const roomMeta = targetRoom || roomsRef.current.find((r) => r.room_no === incoming.room_no);
        if (!roomMeta?.is_muted) {
          if (soundEnabledRef.current) playSubtleChime();
          toast({
            title: `${incoming.sender.full_name} in ${
              roomMeta?.room_type === "direct"
                ? "Direct Message"
                : `#${roomMeta?.display_name || "Live Chat"}`
            }`,
            description: incoming.body.slice(0, 120) || "Sent an attachment",
            variant: "info",
          });
        }
      }
    },
    [markRoomRead, refreshChat, toast]
  );

  const handleUpdatedOrDeletedMessage = useCallback((updatedMsg: ChatMessage) => {
    setMessagesByRoom((prev) => {
      const list = prev[updatedMsg.room_no];
      if (!list) return prev;
      return {
        ...prev,
        [updatedMsg.room_no]: list.map((m) =>
          m.message_no === updatedMsg.message_no ? updatedMsg : m
        ),
      };
    });

    setRooms((prev) =>
      prev.map((room) => {
        if (room.room_no !== updatedMsg.room_no) return room;
        const nextLast =
          room.last_message?.message_no === updatedMsg.message_no
            ? {
                ...room.last_message,
                body: updatedMsg.is_deleted ? "Message deleted" : updatedMsg.body,
              }
            : room.last_message;
        return { ...room, last_message: nextLast };
      })
    );
  }, []);

  useEffect(() => {
    if (!user?.user_no || !user?.company_no) {
      setStatus("disconnected");
      setOnlineUsers(0);
      setOnlineUserList([]);
      setNotifications([]);
      return;
    }

    let disposed = false;

    const clearTimers = () => {
      if (reconnectTimerRef.current) {
        clearTimeout(reconnectTimerRef.current);
        reconnectTimerRef.current = null;
      }
      if (heartbeatTimerRef.current) {
        clearInterval(heartbeatTimerRef.current);
        heartbeatTimerRef.current = null;
      }
    };

    const connect = async () => {
      if (disposed) return;
      const token = getStoredToken();
      if (!token) {
        setStatus("disconnected");
        return;
      }

      setStatus("connecting");
      let ticket: string;
      try {
        ticket = await requestWebSocketTicket();
      } catch {
        if (disposed) return;
        setStatus("disconnected");
        const delayMs = Math.min(1000 * 2 ** retryCountRef.current, 15000);
        retryCountRef.current += 1;
        reconnectTimerRef.current = setTimeout(() => void connect(), delayMs);
        return;
      }

      if (disposed) return;
      const ws = new WebSocket(buildWebSocketUrl(ticket));
      socketRef.current = ws;

      ws.onopen = () => {
        if (disposed) {
          ws.close();
          return;
        }
        retryCountRef.current = 0;
        setStatus("connected");

        heartbeatTimerRef.current = setInterval(() => {
          if (ws.readyState === WebSocket.OPEN) {
            ws.send(JSON.stringify({ type: "ping" }));
          }
        }, 25000);
      };

      ws.onmessage = (event) => {
        if (disposed) return;
        try {
          const payload = JSON.parse(event.data);
          if (!payload || typeof payload !== "object") return;

          switch (payload.type) {
            case "connected": {
              if (Array.isArray(payload.online_user_list)) {
                applyPresenceList(payload.online_user_list as OnlinePresenceUser[]);
              } else if (typeof payload.online_users === "number") {
                setOnlineUsers(payload.online_users);
              }
              if (Array.isArray(payload.recent_notifications)) {
                setNotifications(payload.recent_notifications as LiveNotification[]);
              }
              break;
            }
            case "presence": {
              if (Array.isArray(payload.online_user_list)) {
                applyPresenceList(payload.online_user_list as OnlinePresenceUser[]);
              } else if (typeof payload.online_users === "number") {
                setOnlineUsers(payload.online_users);
              }
              break;
            }
            case "notification": {
              if (payload.data) {
                const incoming = payload.data as LiveNotification;
                setNotifications((prev) => {
                  const filtered = prev.filter((item) => item.id !== incoming.id);
                  return [incoming, ...filtered].slice(0, 30);
                });
                toast({
                  title: incoming.title,
                  description: incoming.message,
                  variant:
                    incoming.severity === "error"
                      ? "error"
                      : incoming.severity === "success"
                      ? "success"
                      : "info",
                });
              }
              break;
            }
            case "chat:message": {
              if (payload.data) handleIncomingChatMessage(payload.data as ChatMessage);
              break;
            }
            case "chat:message_updated":
            case "chat:message_deleted": {
              if (payload.data) handleUpdatedOrDeletedMessage(payload.data as ChatMessage);
              break;
            }
            case "chat:typing": {
              const d = payload.data as {
                room_no: number;
                user_no: number;
                full_name: string;
                is_typing: boolean;
              };
              if (!d || typeof d.room_no !== "number") break;
              setTypingByRoom((prev) => {
                const filtered = (prev[d.room_no] || []).filter((t) => t.user_no !== d.user_no);
                if (!d.is_typing) return { ...prev, [d.room_no]: filtered };
                return {
                  ...prev,
                  [d.room_no]: [
                    ...filtered,
                    {
                      user_no: d.user_no,
                      full_name: d.full_name,
                      expiresAt: Date.now() + 4500,
                    },
                  ],
                };
              });
              break;
            }
            case "chat:read_receipt": {
              const d = payload.data as {
                room_no: number;
                user_no: number;
                full_name: string;
                last_read_message_no: number | null;
              };
              if (!d || !d.last_read_message_no) break;
              setMessagesByRoom((prev) => {
                const list = prev[d.room_no];
                if (!list) return prev;
                return {
                  ...prev,
                  [d.room_no]: list.map((msg) => {
                    if (
                      msg.message_no > d.last_read_message_no! ||
                      msg.sender_user_no === d.user_no ||
                      msg.read_by.some((r) => r.user_no === d.user_no)
                    ) {
                      return msg;
                    }
                    return {
                      ...msg,
                      read_by: [...msg.read_by, { user_no: d.user_no, full_name: d.full_name }],
                    };
                  }),
                };
              });
              break;
            }
            case "chat:room_created":
            case "chat:room_updated": {
              void refreshChat();
              break;
            }
            case "chat:error": {
              if (payload.client_temp_id) {
                setMessagesByRoom((prev) => {
                  const next: Record<number, ChatMessage[]> = {};
                  for (const [k, list] of Object.entries(prev)) {
                    next[Number(k)] = list.filter(
                      (m) => m.client_temp_id !== payload.client_temp_id
                    );
                  }
                  return next;
                });
              }
              toast({
                title: "Live Chat error",
                description: String(payload.detail || "Action could not be completed."),
                variant: "error",
              });
              break;
            }
          }
        } catch {
          // Ignore malformed WS frames
        }
      };

      ws.onerror = () => {
        // Close handler manages clean exponential backoff reconnect
      };

      ws.onclose = (event) => {
        clearTimers();
        if (socketRef.current === ws) socketRef.current = null;
        if (disposed) return;

        setStatus("disconnected");
        if (event.code === 4401 || event.code === 4403 || event.code === 4429) return;

        const delayMs = Math.min(1000 * 2 ** retryCountRef.current, 15000);
        retryCountRef.current += 1;
        reconnectTimerRef.current = setTimeout(() => void connect(), delayMs);
      };
    };

    void connect();

    return () => {
      disposed = true;
      clearTimers();
      if (socketRef.current) {
        socketRef.current.close(1000, "Client unmounted");
        socketRef.current = null;
      }
    };
  }, [
    applyPresenceList,
    handleIncomingChatMessage,
    handleUpdatedOrDeletedMessage,
    refreshChat,
    toast,
    user?.company_no,
    user?.user_no,
  ]);

  const setMyPresence = useCallback(
    (nextStatus: Exclude<PresenceStatus, "offline">) => {
      setMyPresenceState(nextStatus);
      sendWsFrame({ type: "chat:presence_status", status: nextStatus });
    },
    [sendWsFrame]
  );

  const markNotifRead = useCallback(
    (notificationId: string) => {
      if (!user?.user_no) return;
      setNotifications((prev) =>
        prev.map((item) =>
          item.id === notificationId && !item.read_by.includes(user.user_no)
            ? { ...item, read_by: [...item.read_by, user.user_no] }
            : item
        )
      );
      sendWsFrame({ type: "mark_read", id: notificationId });
    },
    [sendWsFrame, user?.user_no]
  );

  const markAllNotifsRead = useCallback(() => {
    if (!user?.user_no) return;
    setNotifications((prev) =>
      prev.map((item) =>
        item.read_by.includes(user.user_no)
          ? item
          : { ...item, read_by: [...item.read_by, user.user_no] }
      )
    );
    sendWsFrame({ type: "mark_all_read" });
  }, [sendWsFrame, user?.user_no]);

  const sendTestAlert = useCallback(async () => {
    setSendingTest(true);
    try {
      await apiRequest("/ws/test", { method: "POST" });
    } catch (err: unknown) {
      toast({
        title: "WebSocket test failed",
        description: err instanceof Error ? err.message : "Unable to broadcast alert.",
        variant: "error",
      });
    } finally {
      setSendingTest(false);
    }
  }, [toast]);

  const sendMessage = useCallback(
    async (roomNo: number, payload: SendMessagePayload) => {
      const currentUser = userRef.current;
      if (!currentUser) return;

      const trimmed = payload.body.trim();
      const attachments = payload.attachments || [];
      if (!trimmed && attachments.length === 0) return;

      const tempId = `tmp-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
      const roomMsgs = messagesByRoom[roomNo] || [];
      const replyTarget = payload.reply_to_message_no
        ? roomMsgs.find((m) => m.message_no === payload.reply_to_message_no)
        : undefined;

      const optimistic: ChatMessage = {
        message_no: -Date.now(),
        room_no: roomNo,
        sender_user_no: currentUser.user_no,
        sender: {
          user_no: currentUser.user_no,
          full_name: currentUser.full_name,
          email: currentUser.email,
          role: currentUser.role,
          avatar_url: currentUser.avatar_url,
          presence: myPresence,
        },
        body: trimmed || `Shared ${attachments.length} attachment(s)`,
        message_type: payload.message_type || (attachments.length && !trimmed ? "file" : "text"),
        reply_to_message_no: payload.reply_to_message_no ?? null,
        reply_to: replyTarget
          ? {
              message_no: replyTarget.message_no,
              sender_user_no: replyTarget.sender_user_no,
              sender_name: replyTarget.sender.full_name,
              body: replyTarget.body.slice(0, 140),
            }
          : null,
        is_pinned: false,
        is_edited: false,
        is_deleted: false,
        attachments,
        reactions: [],
        mentions: payload.mentions || [],
        read_by: [],
        created_at: new Date().toISOString(),
        client_temp_id: tempId,
        pending: true,
      };

      setMessagesByRoom((prev) => ({
        ...prev,
        [roomNo]: [...(prev[roomNo] || []), optimistic],
      }));

      const sentOverWs = sendWsFrame({
        type: "chat:send",
        room_no: roomNo,
        body: trimmed,
        message_type: payload.message_type || "text",
        reply_to_message_no: payload.reply_to_message_no ?? null,
        attachments,
        mentions: payload.mentions || [],
        client_temp_id: tempId,
      });

      if (!sentOverWs) {
        try {
          const saved = await sendChatMessageRest(roomNo, {
            ...payload,
            body: trimmed,
            client_temp_id: tempId,
          });
          handleIncomingChatMessage(saved);
        } catch (err: unknown) {
          setMessagesByRoom((prev) => ({
            ...prev,
            [roomNo]: (prev[roomNo] || []).filter((m) => m.client_temp_id !== tempId),
          }));
          toast({
            title: "Message failed to send",
            description: err instanceof Error ? err.message : "Please try again.",
            variant: "error",
          });
        }
      }
    },
    [handleIncomingChatMessage, messagesByRoom, myPresence, sendWsFrame, toast]
  );

  const editMessage = useCallback(
    async (messageNo: number, body: string) => {
      if (!sendWsFrame({ type: "chat:edit", message_no: messageNo, body })) {
        handleUpdatedOrDeletedMessage(await editChatMessageRest(messageNo, body));
      }
    },
    [handleUpdatedOrDeletedMessage, sendWsFrame]
  );

  const deleteMessage = useCallback(
    async (messageNo: number) => {
      if (!sendWsFrame({ type: "chat:delete", message_no: messageNo })) {
        handleUpdatedOrDeletedMessage(await deleteChatMessageRest(messageNo));
      }
    },
    [handleUpdatedOrDeletedMessage, sendWsFrame]
  );

  const toggleReaction = useCallback(
    async (messageNo: number, emoji: string) => {
      if (!sendWsFrame({ type: "chat:react", message_no: messageNo, emoji })) {
        handleUpdatedOrDeletedMessage(await toggleChatReactionRest(messageNo, emoji));
      }
    },
    [handleUpdatedOrDeletedMessage, sendWsFrame]
  );

  const togglePin = useCallback(
    async (messageNo: number) => {
      if (!sendWsFrame({ type: "chat:pin", message_no: messageNo })) {
        handleUpdatedOrDeletedMessage(await toggleChatPinRest(messageNo));
      }
    },
    [handleUpdatedOrDeletedMessage, sendWsFrame]
  );

  const lastTypingSentRef = useRef<number>(0);
  const sendTyping = useCallback(
    (roomNo: number, isTyping: boolean) => {
      const now = Date.now();
      if (isTyping && now - lastTypingSentRef.current < 1600) return;
      lastTypingSentRef.current = isTyping ? now : 0;
      sendWsFrame({ type: "chat:typing", room_no: roomNo, is_typing: isTyping });
    },
    [sendWsFrame]
  );

  const createChannel = useCallback(
    async (payload: {
      name: string;
      description?: string;
      room_type?: "channel" | "support";
      is_private?: boolean;
      member_user_nos?: number[];
    }) => {
      const created = await createChatChannel(payload);
      await refreshChat();
      setActiveRoomNo(created.room_no);
      void loadRoomMessages(created.room_no);
      return created;
    },
    [loadRoomMessages, refreshChat]
  );

  const openDirectChat = useCallback(
    async (targetUserNo: number) => {
      const dmRoom = await createOrGetDirectRoom(targetUserNo);
      await refreshChat();
      setActiveRoomNo(dmRoom.room_no);
      void loadRoomMessages(dmRoom.room_no);
      return dmRoom;
    },
    [loadRoomMessages, refreshChat]
  );

  const updateRoomDetails = useCallback(
    async (roomNo: number, payload: { name?: string; description?: string }) => {
      const updated = await updateChatRoom(roomNo, payload);
      setRooms((prev) => prev.map((r) => (r.room_no === roomNo ? updated : r)));
      return updated;
    },
    []
  );

  const addMembersToRoom = useCallback(async (roomNo: number, userNos: number[]) => {
    const updated = await addChatRoomMembers(roomNo, userNos);
    setRooms((prev) => prev.map((r) => (r.room_no === roomNo ? updated : r)));
    return updated;
  }, []);

  const toggleMuteRoom = useCallback(async (roomNo: number) => {
    const res = await toggleChatRoomMute(roomNo);
    setRooms((prev) =>
      prev.map((r) => (r.room_no === roomNo ? { ...r, is_muted: res.is_muted } : r))
    );
  }, []);

  const toggleDock = useCallback(() => {
    setDockOpen((prev) => !prev);
  }, []);

  const unreadNotifCount = useMemo(
    () =>
      user?.user_no
        ? notifications.filter((item) => !item.read_by.includes(user.user_no)).length
        : 0,
    [notifications, user?.user_no]
  );

  const totalChatUnread = useMemo(
    () => rooms.reduce((sum, r) => sum + (r.is_muted ? 0 : r.unread_count), 0),
    [rooms]
  );

  const value = useMemo<RealtimeContextValue>(
    () => ({
      user,
      status,
      connected: status === "connected",
      onlineUsers,
      onlineUserList,
      myPresence,
      setMyPresence,
      notifications,
      unreadNotifCount,
      sendingTest,
      markNotifRead,
      markAllNotifsRead,
      sendTestAlert,
      rooms,
      companyUsers,
      activeRoomNo,
      setActiveRoomNo,
      selectRoom,
      messagesByRoom,
      hasMoreByRoom,
      typingByRoom,
      loadingRooms,
      loadingMessagesRoom,
      totalChatUnread,
      dockOpen,
      setDockOpen,
      toggleDock,
      soundEnabled,
      setSoundEnabled,
      refreshChat,
      loadRoomMessages,
      sendMessage,
      editMessage,
      deleteMessage,
      toggleReaction,
      togglePin,
      sendTyping,
      markRoomRead,
      createChannel,
      openDirectChat,
      updateRoomDetails,
      addMembersToRoom,
      toggleMuteRoom,
    }),
    [
      activeRoomNo,
      addMembersToRoom,
      companyUsers,
      createChannel,
      deleteMessage,
      dockOpen,
      editMessage,
      hasMoreByRoom,
      loadRoomMessages,
      loadingMessagesRoom,
      loadingRooms,
      markAllNotifsRead,
      markNotifRead,
      markRoomRead,
      messagesByRoom,
      myPresence,
      notifications,
      onlineUserList,
      onlineUsers,
      openDirectChat,
      refreshChat,
      rooms,
      selectRoom,
      sendMessage,
      sendTestAlert,
      sendTyping,
      sendingTest,
      setMyPresence,
      setSoundEnabled,
      soundEnabled,
      status,
      toggleDock,
      toggleMuteRoom,
      togglePin,
      toggleReaction,
      totalChatUnread,
      typingByRoom,
      unreadNotifCount,
      updateRoomDetails,
      user,
    ]
  );

  return <RealtimeContext.Provider value={value}>{children}</RealtimeContext.Provider>;
}

export function useRealtime(): RealtimeContextValue {
  const ctx = useContext(RealtimeContext);
  if (!ctx) {
    throw new Error("useRealtime must be used inside RealtimeProvider.");
  }
  return ctx;
}
