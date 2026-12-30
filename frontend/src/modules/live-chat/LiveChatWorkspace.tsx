"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import {
  ArrowDown,
  BellOff,
  ChevronLeft,
  Hash,
  Info,
  Loader2,
  Lock,
  MessageSquare,
  Search,
  SquarePen,
  Volume2,
  VolumeX,
  X,
} from "lucide-react";
import { formatRelativeTime } from "@/lib/format";
import { useRealtime } from "@/providers/RealtimeProvider";
import { useToast } from "@/providers/ToastProvider";
import { buildChatAttachmentUrl, searchChatMessages } from "./api";
import ChatComposer from "./components/ChatComposer";
import ChatMessageBubble from "./components/ChatMessageBubble";
import NewConversationModal from "./components/NewConversationModal";
import { ChatAvatar, PresenceDot } from "./components/PresenceDot";
import RoomInspectorDrawer from "./components/RoomInspectorDrawer";
import type { ChatAttachment, ChatMessage, ChatSearchResult, PresenceStatus } from "./types";

function formatDayHeading(iso?: string): string {
  if (!iso) return "Today";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "Today";
  const today = new Date();
  const yesterday = new Date();
  yesterday.setDate(today.getDate() - 1);
  if (d.toDateString() === today.toDateString()) return "Today";
  if (d.toDateString() === yesterday.toDateString()) return "Yesterday";
  return d.toLocaleDateString(undefined, { weekday: "short", month: "short", day: "numeric" });
}

const PRESENCE_CYCLE: Array<Exclude<PresenceStatus, "offline">> = ["online", "away", "busy"];
const BOT_QUICK_PROMPTS = [
  "Workspace summary",
  "Catalog items",
  "Stores & warehouses",
  "Who is online?",
];

export default function LiveChatWorkspace() {
  const searchParams = useSearchParams();
  const { toast } = useToast();
  const {
    user,
    status: wsStatus,
    connected,
    onlineUsers,
    myPresence,
    setMyPresence,
    rooms,
    companyUsers,
    activeRoomNo,
    selectRoom,
    messagesByRoom,
    hasMoreByRoom,
    typingByRoom,
    loadingRooms,
    loadingMessagesRoom,
    soundEnabled,
    setSoundEnabled,
    loadRoomMessages,
    sendMessage,
    editMessage,
    deleteMessage,
    toggleReaction,
    togglePin,
    sendTyping,
    createChannel,
    openDirectChat,
    updateRoomDetails,
    addMembersToRoom,
    toggleMuteRoom,
  } = useRealtime();

  const [filterTab, setFilterTab] = useState<"all" | "channels" | "direct">("all");
  const [roomSearch, setRoomSearch] = useState("");
  const [replyTo, setReplyTo] = useState<ChatMessage | null>(null);
  const [inspectorOpen, setInspectorOpen] = useState(false);
  const [newChatOpen, setNewChatOpen] = useState(false);

  const [inChatSearchOpen, setInChatSearchOpen] = useState(false);
  const [inChatQuery, setInChatQuery] = useState("");
  const [searchResults, setSearchResults] = useState<ChatSearchResult[]>([]);
  const [searching, setSearching] = useState(false);

  const [highlightedMsgNo, setHighlightedMsgNo] = useState<number | null>(null);
  const [lightboxImage, setLightboxImage] = useState<ChatAttachment | null>(null);
  const [showScrollBottom, setShowScrollBottom] = useState(false);
  const [mobileShowList, setMobileShowList] = useState(false);

  const messagesScrollRef = useRef<HTMLDivElement>(null);
  const prevRoomRef = useRef<number | null>(null);
  const prevCountRef = useRef<number>(0);

  useEffect(() => {
    const paramRoom = Number(searchParams.get("room"));
    if (paramRoom && rooms.some((r) => r.room_no === paramRoom) && activeRoomNo !== paramRoom) {
      selectRoom(paramRoom);
    }
  }, [activeRoomNo, rooms, searchParams, selectRoom]);

  useEffect(() => {
    if (activeRoomNo && !messagesByRoom[activeRoomNo]) {
      void loadRoomMessages(activeRoomNo);
    }
  }, [activeRoomNo, loadRoomMessages, messagesByRoom]);

  const activeRoom = useMemo(
    () => rooms.find((r) => r.room_no === activeRoomNo) || rooms[0] || null,
    [activeRoomNo, rooms]
  );

  const activeMessages = useMemo(
    () => (activeRoom ? messagesByRoom[activeRoom.room_no] || [] : []),
    [activeRoom, messagesByRoom]
  );

  const activeTypers = useMemo(
    () => (activeRoom ? typingByRoom[activeRoom.room_no] || [] : []),
    [activeRoom, typingByRoom]
  );

  useEffect(() => {
    const el = messagesScrollRef.current;
    if (!el || !activeRoom) return;
    const roomChanged = prevRoomRef.current !== activeRoom.room_no;
    const grew = activeMessages.length > prevCountRef.current;
    const nearBottom = el.scrollHeight - el.scrollTop - el.clientHeight < 180;

    if (roomChanged || (grew && nearBottom)) {
      requestAnimationFrame(() => {
        el.scrollTo({ top: el.scrollHeight, behavior: roomChanged ? "auto" : "smooth" });
      });
    }
    prevRoomRef.current = activeRoom.room_no;
    prevCountRef.current = activeMessages.length;
  }, [activeMessages.length, activeRoom]);

  useEffect(() => {
    if (!inChatSearchOpen) {
      setInChatQuery("");
      setSearchResults([]);
      return;
    }
    const trimmed = inChatQuery.trim();
    if (trimmed.length < 2) {
      setSearchResults([]);
      return;
    }
    const timer = setTimeout(async () => {
      setSearching(true);
      try {
        setSearchResults(await searchChatMessages(trimmed));
      } catch {
        setSearchResults([]);
      } finally {
        setSearching(false);
      }
    }, 240);
    return () => clearTimeout(timer);
  }, [inChatQuery, inChatSearchOpen]);

  const visibleRooms = useMemo(() => {
    const q = roomSearch.trim().toLowerCase();
    return rooms.filter((r) => {
      if (filterTab === "channels" && r.room_type === "direct") return false;
      if (filterTab === "direct" && r.room_type !== "direct") return false;
      if (!q) return true;
      return (
        r.display_name.toLowerCase().includes(q) ||
        r.description.toLowerCase().includes(q) ||
        (r.last_message?.body || "").toLowerCase().includes(q)
      );
    });
  }, [filterTab, roomSearch, rooms]);

  const jumpToMessage = (messageNo: number) => {
    setHighlightedMsgNo(messageNo);
    const el = document.getElementById(`chat-msg-${messageNo}`);
    if (el) el.scrollIntoView({ behavior: "smooth", block: "center" });
    setTimeout(() => {
      setHighlightedMsgNo((cur) => (cur === messageNo ? null : cur));
    }, 2000);
  };

  const handleLoadOlder = async () => {
    if (!activeRoom || !activeMessages.length) return;
    const oldest = activeMessages[0].message_no;
    if (oldest > 0) await loadRoomMessages(activeRoom.room_no, { before: oldest });
  };

  const cycleMyPresence = () => {
    const idx = PRESENCE_CYCLE.indexOf(myPresence);
    const next = PRESENCE_CYCLE[(idx + 1) % PRESENCE_CYCLE.length];
    setMyPresence(next);
  };

  const activeRoomOnlineCount = useMemo(() => {
    if (!activeRoom) return 0;
    return activeRoom.members.filter((m) => m.presence !== "offline").length;
  }, [activeRoom]);

  const isAdmin = (user?.role || "").toLowerCase() === "admin";

  return (
    <div className="flex-1 min-h-0 h-[calc(100vh-88px)] flex rounded-2xl surface-card overflow-hidden">
      {/* LEFT CONVERSATION LIST */}
      <aside
        className={`${
          mobileShowList ? "flex w-full absolute inset-0 z-20" : "hidden md:flex md:w-[300px] xl:w-[324px]"
        } shrink-0 flex-col border-r border-slate-200/80 dark:border-emerald-300/[0.10] bg-white/85 dark:bg-[#05130f]/95 backdrop-blur-xl`}
      >
        {/* Clean Header */}
        <div className="px-4 pt-4 pb-3 space-y-3 border-b border-slate-200/70 dark:border-emerald-300/[0.08]">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h1 className="text-[15px] font-bold tracking-tight text-slate-900 dark:text-emerald-50">
                Messages
              </h1>
              <div className="flex items-center gap-1.5 text-[11px] text-slate-500 dark:text-emerald-200/60 mt-0.5">
                <span
                  className={`h-1.5 w-1.5 rounded-full ${
                    connected ? "bg-emerald-500 dark:bg-emerald-400" : "bg-amber-400"
                  }`}
                />
                <span>
                  {connected
                    ? `${onlineUsers} active now`
                    : wsStatus === "connecting"
                    ? "Connecting..."
                    : "Reconnecting..."}
                </span>
              </div>
            </div>

            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => setNewChatOpen(true)}
                title="New conversation"
                className="h-8 w-8 rounded-xl bg-indigo-50 dark:bg-emerald-500/15 text-indigo-600 dark:text-emerald-300 hover:bg-indigo-100 dark:hover:bg-emerald-500/25 flex items-center justify-center transition"
              >
                <SquarePen className="h-4 w-4" />
              </button>
              {mobileShowList && (
                <button
                  type="button"
                  onClick={() => setMobileShowList(false)}
                  className="md:hidden h-8 w-8 rounded-xl text-slate-500 flex items-center justify-center"
                >
                  <X className="h-4 w-4" />
                </button>
              )}
            </div>
          </div>

          {/* Search Bar */}
          <div className="relative">
            <Search className="h-3.5 w-3.5 text-slate-400 dark:text-emerald-200/50 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              value={roomSearch}
              onChange={(e) => setRoomSearch(e.target.value)}
              placeholder="Search conversations..."
              className="w-full h-9 rounded-xl border border-slate-200/85 dark:border-emerald-300/12 bg-slate-50/85 dark:bg-emerald-300/[0.05] pl-9 pr-3 text-xs text-slate-900 dark:text-emerald-50 placeholder:text-slate-400 dark:placeholder:text-emerald-200/45 focus:outline-none focus:bg-white dark:focus:bg-[#061813] focus:border-indigo-400 dark:focus:border-emerald-400/40 transition"
            />
          </div>

          {/* Segmented Filter Tabs */}
          <div className="grid grid-cols-3 gap-1 rounded-xl bg-slate-100/90 dark:bg-emerald-300/[0.06] p-1">
            {(
              [
                { id: "all", label: "All" },
                { id: "channels", label: "Channels" },
                { id: "direct", label: "Direct" },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFilterTab(tab.id)}
                className={`rounded-lg py-1 text-[11px] font-semibold transition ${
                  filterTab === tab.id
                    ? "bg-white dark:bg-[#0e3026] text-slate-900 dark:text-emerald-50 shadow-xs"
                    : "text-slate-500 dark:text-emerald-200/60 hover:text-slate-800 dark:hover:text-emerald-100"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {/* Unified Conversation List */}
        <div className="flex-1 overflow-y-auto sidebar-scroll p-2 space-y-1">
          {loadingRooms && rooms.length === 0 ? (
            <div className="py-12 flex justify-center">
              <Loader2 className="h-5 w-5 animate-spin text-indigo-500 dark:text-emerald-400" />
            </div>
          ) : visibleRooms.length === 0 ? (
            <div className="py-12 px-4 text-center space-y-2">
              <p className="text-xs font-medium text-slate-500 dark:text-emerald-200/65">
                {filterTab === "direct"
                  ? "No direct conversations yet."
                  : "No matching conversations."}
              </p>
              <button
                type="button"
                onClick={() => setNewChatOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-50 dark:bg-emerald-500/15 px-3 py-1.5 text-xs font-semibold text-indigo-600 dark:text-emerald-300 hover:bg-indigo-100 dark:hover:bg-emerald-500/25 transition"
              >
                <SquarePen className="h-3.5 w-3.5" />
                Start a conversation
              </button>
            </div>
          ) : (
            visibleRooms.map((room) => {
              const selected = activeRoom?.room_no === room.room_no;
              const isDirect = room.room_type === "direct";
              return (
                <button
                  key={room.room_no}
                  type="button"
                  onClick={() => {
                    selectRoom(room.room_no);
                    setReplyTo(null);
                    setMobileShowList(false);
                  }}
                  className={`w-full flex items-center gap-3 rounded-xl px-3 py-2.5 text-left transition-all ${
                    selected
                      ? "bg-indigo-50/95 dark:bg-emerald-500/[0.16] ring-1 ring-indigo-200/90 dark:ring-emerald-400/30"
                      : "hover:bg-slate-100/80 dark:hover:bg-emerald-300/[0.06]"
                  }`}
                >
                  {isDirect ? (
                    <ChatAvatar
                      name={room.display_name}
                      avatarUrl={room.dm_peer?.avatar_url}
                      presence={room.dm_peer?.presence || "offline"}
                      isBot={room.dm_peer?.role === "bot"}
                      size="md"
                    />
                  ) : (
                    <span
                      className={`h-9 w-9 rounded-xl flex items-center justify-center shrink-0 transition ${
                        selected
                          ? "bg-indigo-600 dark:bg-emerald-500 text-white shadow-xs"
                          : "bg-slate-100 dark:bg-emerald-300/[0.08] text-slate-500 dark:text-emerald-200/70"
                      }`}
                    >
                      {room.is_private ? (
                        <Lock className="h-4 w-4" />
                      ) : (
                        <Hash className="h-4 w-4" />
                      )}
                    </span>
                  )}

                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className={`text-[13px] truncate ${
                          selected || room.unread_count > 0
                            ? "font-semibold text-slate-900 dark:text-emerald-50"
                            : "font-medium text-slate-800 dark:text-emerald-100/90"
                        }`}
                      >
                        {room.display_name}
                      </span>
                      <span className="text-[10px] text-slate-400 dark:text-emerald-200/45 shrink-0 tabular-nums">
                        {formatRelativeTime(room.last_message?.created_at || room.last_message_at)}
                      </span>
                    </div>

                    <div className="flex items-center justify-between gap-2 mt-0.5">
                      <span
                        className={`text-[11.5px] truncate ${
                          room.unread_count > 0
                            ? "font-medium text-slate-700 dark:text-emerald-100"
                            : "text-slate-400 dark:text-emerald-200/55"
                        }`}
                      >
                        {room.last_message
                          ? isDirect
                            ? room.last_message.body
                            : `${room.last_message.sender_name.split(" ")[0]}: ${room.last_message.body}`
                          : room.description || "No messages yet"}
                      </span>

                      {room.is_muted ? (
                        <BellOff className="h-3 w-3 text-slate-400 shrink-0" />
                      ) : room.unread_count > 0 ? (
                        <span className="min-w-[18px] h-[18px] rounded-full bg-indigo-600 dark:bg-emerald-500 px-1.5 text-[10px] font-bold text-white flex items-center justify-center tabular-nums shrink-0">
                          {room.unread_count > 99 ? "99+" : room.unread_count}
                        </span>
                      ) : null}
                    </div>
                  </div>
                </button>
              );
            })
          )}
        </div>

        {/* Minimal Footer: Presence & Sound */}
        {user && (
          <div className="px-3.5 py-2.5 border-t border-slate-200/70 dark:border-emerald-300/[0.08] flex items-center justify-between gap-2 bg-slate-50/70 dark:bg-emerald-300/[0.02]">
            <button
              type="button"
              onClick={cycleMyPresence}
              title="Click to switch status (Online / Away / Busy)"
              className="flex items-center gap-2.5 min-w-0 rounded-xl px-1.5 py-1 hover:bg-slate-200/60 dark:hover:bg-emerald-300/10 transition text-left"
            >
              <ChatAvatar
                name={user.full_name}
                avatarUrl={user.avatar_url}
                presence={myPresence}
                size="sm"
              />
              <div className="min-w-0">
                <div className="text-xs font-semibold text-slate-800 dark:text-emerald-50 truncate">
                  {user.full_name}
                </div>
                <div className="flex items-center gap-1 text-[10.5px] text-slate-500 dark:text-emerald-200/60 capitalize">
                  <PresenceDot status={myPresence} size="xs" />
                  <span>{myPresence}</span>
                </div>
              </div>
            </button>

            <button
              type="button"
              onClick={() => setSoundEnabled(!soundEnabled)}
              title={soundEnabled ? "Mute notification sound" : "Enable notification sound"}
              className="h-8 w-8 rounded-xl text-slate-500 dark:text-emerald-200/65 hover:text-indigo-600 dark:hover:text-emerald-300 hover:bg-slate-200/60 dark:hover:bg-emerald-300/10 flex items-center justify-center shrink-0 transition"
            >
              {soundEnabled ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />}
            </button>
          </div>
        )}
      </aside>

      {/* CENTER CONVERSATION CANVAS */}
      <section className="flex-1 min-w-0 flex flex-col bg-slate-50/45 dark:bg-[#061611]/75">
        {activeRoom ? (
          <>
            {/* Clean Conversation Header */}
            <header className="px-4 py-3 border-b border-slate-200/80 dark:border-emerald-300/[0.10] bg-white/90 dark:bg-[#061612]/90 backdrop-blur-xl flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <button
                  type="button"
                  onClick={() => setMobileShowList(true)}
                  className="md:hidden h-8 w-8 rounded-xl border border-slate-200 dark:border-emerald-300/15 flex items-center justify-center text-slate-600 dark:text-emerald-100 shrink-0"
                >
                  <ChevronLeft className="h-4 w-4" />
                </button>

                {activeRoom.room_type === "direct" ? (
                  <ChatAvatar
                    name={activeRoom.display_name}
                    avatarUrl={activeRoom.dm_peer?.avatar_url}
                    presence={activeRoom.dm_peer?.presence || "offline"}
                    isBot={activeRoom.dm_peer?.role === "bot"}
                    size="md"
                  />
                ) : (
                  <span className="h-9 w-9 rounded-xl bg-indigo-50 dark:bg-emerald-500/15 border border-indigo-200/75 dark:border-emerald-400/25 text-indigo-600 dark:text-emerald-300 flex items-center justify-center shrink-0">
                    {activeRoom.is_private ? (
                      <Lock className="h-4 w-4" />
                    ) : (
                      <Hash className="h-4 w-4" />
                    )}
                  </span>
                )}

                <div className="min-w-0">
                  <h2 className="text-sm font-bold text-slate-900 dark:text-emerald-50 truncate">
                    {activeRoom.room_type === "direct"
                      ? activeRoom.display_name
                      : `#${activeRoom.display_name}`}
                  </h2>
                  <p className="text-[11px] text-slate-500 dark:text-emerald-200/60 truncate">
                    {activeRoom.room_type === "direct"
                      ? activeRoom.dm_peer?.role === "bot"
                        ? "Smart ERP Assistant · Always online"
                        : (activeRoom.dm_peer?.presence || "offline").replace(/^./, (c) =>
                            c.toUpperCase()
                          )
                      : `${activeRoom.member_count} ${
                          activeRoom.member_count === 1 ? "member" : "members"
                        }${activeRoomOnlineCount > 0 ? ` · ${activeRoomOnlineCount} online` : ""}`}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => setInChatSearchOpen((p) => !p)}
                  title="Search messages"
                  className={`h-8 w-8 rounded-xl border flex items-center justify-center transition ${
                    inChatSearchOpen
                      ? "bg-indigo-50 dark:bg-emerald-500/20 border-indigo-300 dark:border-emerald-400/40 text-indigo-600 dark:text-emerald-200"
                      : "border-slate-200/85 dark:border-emerald-300/15 bg-white/85 dark:bg-emerald-300/[0.05] text-slate-500 dark:text-emerald-200/70 hover:text-slate-900 dark:hover:text-emerald-50"
                  }`}
                >
                  <Search className="h-4 w-4" />
                </button>

                <button
                  type="button"
                  onClick={() => setInspectorOpen((p) => !p)}
                  title="Conversation info"
                  className={`h-8 w-8 rounded-xl border flex items-center justify-center transition ${
                    inspectorOpen
                      ? "bg-indigo-50 dark:bg-emerald-500/20 border-indigo-300 dark:border-emerald-400/40 text-indigo-600 dark:text-emerald-200"
                      : "border-slate-200/85 dark:border-emerald-300/15 bg-white/85 dark:bg-emerald-300/[0.05] text-slate-500 dark:text-emerald-200/70 hover:text-slate-900 dark:hover:text-emerald-50"
                  }`}
                >
                  <Info className="h-4 w-4" />
                </button>
              </div>
            </header>

            {/* Expandable Message Search Strip */}
            <AnimatePresence>
              {inChatSearchOpen && (
                <motion.div
                  initial={{ height: 0, opacity: 0 }}
                  animate={{ height: "auto", opacity: 1 }}
                  exit={{ height: 0, opacity: 0 }}
                  className="overflow-hidden border-b border-slate-200/80 dark:border-emerald-300/[0.10] bg-white/95 dark:bg-[#071a14]"
                >
                  <div className="px-4 py-2.5 space-y-2">
                    <div className="flex items-center gap-2">
                      <Search className="h-3.5 w-3.5 text-indigo-500 dark:text-emerald-300 shrink-0" />
                      <input
                        autoFocus
                        value={inChatQuery}
                        onChange={(e) => setInChatQuery(e.target.value)}
                        placeholder="Search messages across conversations..."
                        className="flex-1 bg-transparent text-xs text-slate-900 dark:text-emerald-50 focus:outline-none"
                      />
                      {searching && (
                        <Loader2 className="h-3.5 w-3.5 animate-spin text-indigo-500 dark:text-emerald-300" />
                      )}
                      <button
                        type="button"
                        onClick={() => setInChatSearchOpen(false)}
                        className="text-slate-400 hover:text-slate-700 dark:hover:text-emerald-100"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </div>

                    {inChatQuery.trim().length >= 2 && (
                      <div className="max-h-44 overflow-y-auto space-y-1 pt-1 border-t border-slate-200/70 dark:border-emerald-300/[0.08]">
                        {searchResults.length === 0 && !searching ? (
                          <p className="py-2 text-center text-[11px] text-slate-400 dark:text-emerald-200/50">
                            No results found.
                          </p>
                        ) : (
                          searchResults.map((res) => (
                            <button
                              key={res.message_no}
                              type="button"
                              onClick={async () => {
                                setInChatSearchOpen(false);
                                selectRoom(res.room_no);
                                if (!messagesByRoom[res.room_no]) {
                                  await loadRoomMessages(res.room_no);
                                }
                                setTimeout(() => jumpToMessage(res.message_no), 150);
                              }}
                              className="w-full flex items-center justify-between gap-3 rounded-lg px-2.5 py-1.5 text-left hover:bg-indigo-50/80 dark:hover:bg-emerald-500/15 transition"
                            >
                              <div className="min-w-0 text-xs">
                                <span className="font-semibold text-indigo-600 dark:text-emerald-300 mr-1.5">
                                  {res.room_type === "direct" ? res.room_name : `#${res.room_name}`}
                                </span>
                                <span className="text-slate-700 dark:text-emerald-50 truncate">
                                  {res.sender_name.split(" ")[0]}: {res.body}
                                </span>
                              </div>
                              <span className="text-[10px] text-slate-400 shrink-0">
                                {formatRelativeTime(res.created_at)}
                              </span>
                            </button>
                          ))
                        )}
                      </div>
                    )}
                  </div>
                </motion.div>
              )}
            </AnimatePresence>

            {/* Message Feed */}
            <div
              ref={messagesScrollRef}
              onScroll={(e) => {
                const el = e.currentTarget;
                setShowScrollBottom(el.scrollHeight - el.scrollTop - el.clientHeight > 220);
              }}
              className="relative flex-1 overflow-y-auto px-4 sm:px-6 py-4"
            >
              {hasMoreByRoom[activeRoom.room_no] && (
                <div className="flex justify-center pb-3">
                  <button
                    type="button"
                    disabled={loadingMessagesRoom === activeRoom.room_no}
                    onClick={() => void handleLoadOlder()}
                    className="inline-flex items-center gap-1.5 rounded-full border border-slate-200/85 dark:border-emerald-300/15 bg-white dark:bg-[#0a211b] px-3.5 py-1 text-[11px] font-semibold text-slate-600 dark:text-emerald-200 hover:border-indigo-300 dark:hover:border-emerald-400/35 transition"
                  >
                    {loadingMessagesRoom === activeRoom.room_no && (
                      <Loader2 className="h-3 w-3 animate-spin" />
                    )}
                    Load older messages
                  </button>
                </div>
              )}

              {loadingMessagesRoom === activeRoom.room_no && activeMessages.length === 0 ? (
                <div className="h-full flex items-center justify-center">
                  <Loader2 className="h-5 w-5 animate-spin text-indigo-500 dark:text-emerald-400" />
                </div>
              ) : activeMessages.length === 0 ? (
                <div className="h-full flex flex-col items-center justify-center text-center max-w-xs mx-auto space-y-2">
                  <span className="h-11 w-11 rounded-2xl bg-indigo-50 dark:bg-emerald-500/15 text-indigo-600 dark:text-emerald-300 flex items-center justify-center">
                    <MessageSquare className="h-5 w-5" />
                  </span>
                  <h3 className="text-sm font-bold text-slate-900 dark:text-emerald-50">
                    Say hello in {activeRoom.display_name}
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-emerald-200/60">
                    Send your first message or drop a file to share with the team.
                  </p>
                </div>
              ) : (
                activeMessages.map((msg, index) => {
                  const prev = index > 0 ? activeMessages[index - 1] : null;
                  const curDay = formatDayHeading(msg.created_at);
                  const prevDay = prev ? formatDayHeading(prev.created_at) : null;
                  const showDaySeparator = curDay !== prevDay;

                  const groupedWithPrev =
                    !showDaySeparator &&
                    !!prev &&
                    prev.message_type !== "system" &&
                    msg.message_type !== "system" &&
                    prev.sender_user_no === msg.sender_user_no &&
                    Math.abs(
                      new Date(msg.created_at).getTime() - new Date(prev.created_at).getTime()
                    ) <
                      5 * 60 * 1000;

                  return (
                    <React.Fragment key={msg.client_temp_id || msg.message_no}>
                      {showDaySeparator && (
                        <div className="my-4 flex items-center justify-center">
                          <span className="rounded-full bg-slate-200/70 dark:bg-emerald-300/[0.08] px-3 py-0.5 text-[10.5px] font-semibold text-slate-500 dark:text-emerald-200/70">
                            {curDay}
                          </span>
                        </div>
                      )}

                      <ChatMessageBubble
                        message={msg}
                        currentUserNo={user?.user_no ?? 0}
                        isAdmin={isAdmin}
                        groupedWithPrev={groupedWithPrev}
                        highlighted={highlightedMsgNo === msg.message_no}
                        onReply={setReplyTo}
                        onEdit={editMessage}
                        onDelete={deleteMessage}
                        onToggleReaction={toggleReaction}
                        onTogglePin={togglePin}
                        onJumpToMessage={jumpToMessage}
                        onPreviewImage={setLightboxImage}
                      />
                    </React.Fragment>
                  );
                })
              )}

              {/* Smooth Conversational Typing Bubble */}
              {activeTypers.length > 0 && (
                <div className="mt-3 flex items-center gap-2 pl-9">
                  <div className="inline-flex items-center gap-2 rounded-2xl rounded-bl-md bg-white dark:bg-[#0b231c] border border-slate-200/85 dark:border-emerald-300/[0.12] px-3.5 py-2 shadow-xs">
                    <span className="inline-flex gap-1">
                      <span className="h-1.5 w-1.5 rounded-full bg-indigo-500 dark:bg-emerald-400 animate-bounce [animation-delay:-0.2s]" />
                      <span className="h-1.5 w-1.5 rounded-full bg-indigo-500 dark:bg-emerald-400 animate-bounce [animation-delay:-0.1s]" />
                      <span className="h-1.5 w-1.5 rounded-full bg-indigo-500 dark:bg-emerald-400 animate-bounce" />
                    </span>
                    <span className="text-[11px] text-slate-500 dark:text-emerald-200/70">
                      {activeTypers.map((t) => t.full_name.split(" ")[0]).join(", ")} typing
                    </span>
                  </div>
                </div>
              )}

              {/* Scroll to Latest Floating Button */}
              <AnimatePresence>
                {showScrollBottom && (
                  <motion.button
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: 10 }}
                    type="button"
                    onClick={() =>
                      messagesScrollRef.current?.scrollTo({
                        top: messagesScrollRef.current.scrollHeight,
                        behavior: "smooth",
                      })
                    }
                    className="sticky bottom-3 left-1/2 -translate-x-1/2 mx-auto flex items-center gap-1.5 rounded-full bg-white dark:bg-[#0b261e] border border-slate-200 dark:border-emerald-300/20 px-3 py-1.5 text-[11px] font-semibold text-slate-700 dark:text-emerald-100 shadow-lg hover:bg-slate-50 dark:hover:bg-[#103329]"
                  >
                    <ArrowDown className="h-3.5 w-3.5 text-indigo-600 dark:text-emerald-300" />
                    Jump to latest
                  </motion.button>
                )}
              </AnimatePresence>
            </div>

            {/* Quick-Ask Chips (Only in Nova Assistant Direct Chat) */}
            {activeRoom.room_type === "direct" && activeRoom.dm_peer?.role === "bot" && (
              <div className="px-4 pt-2 pb-1 flex items-center gap-1.5 overflow-x-auto no-scrollbar bg-white/70 dark:bg-[#061612]/70 border-t border-slate-200/60 dark:border-emerald-300/[0.08]">
                {BOT_QUICK_PROMPTS.map((prompt) => (
                  <button
                    key={prompt}
                    type="button"
                    onClick={() => void sendMessage(activeRoom.room_no, { body: prompt })}
                    className="shrink-0 rounded-full border border-indigo-200/80 dark:border-emerald-400/25 bg-indigo-50/75 dark:bg-emerald-500/10 px-3 py-1 text-[11px] font-semibold text-indigo-700 dark:text-emerald-200 hover:bg-indigo-100/90 dark:hover:bg-emerald-500/20 transition"
                  >
                    {prompt}
                  </button>
                ))}
              </div>
            )}

            {/* Clean Composer */}
            <ChatComposer
              roomName={
                activeRoom.room_type === "direct"
                  ? activeRoom.display_name
                  : `#${activeRoom.display_name}`
              }
              companyUsers={companyUsers}
              replyTo={replyTo}
              onCancelReply={() => setReplyTo(null)}
              onTyping={(isTyping) => sendTyping(activeRoom.room_no, isTyping)}
              onSend={(payload) => sendMessage(activeRoom.room_no, payload)}
            />
          </>
        ) : (
          <div className="flex-1 flex items-center justify-center text-xs text-slate-400">
            Select a conversation to begin.
          </div>
        )}
      </section>

      {/* RIGHT INSPECTOR DRAWER */}
      {inspectorOpen && activeRoom && (
        <RoomInspectorDrawer
          key={activeRoom.room_no}
          room={activeRoom}
          messages={activeMessages}
          companyUsers={companyUsers}
          currentUserNo={user?.user_no ?? 0}
          onClose={() => setInspectorOpen(false)}
          onJumpToMessage={jumpToMessage}
          onTogglePin={togglePin}
          onStartDirectChat={async (uid) => {
            await openDirectChat(uid);
          }}
          onAddMembers={async (uids) => {
            await addMembersToRoom(activeRoom.room_no, uids);
            toast({ title: "Member added", variant: "success" });
          }}
          onUpdateRoom={async (payload) => {
            await updateRoomDetails(activeRoom.room_no, payload);
            toast({ title: "Description updated", variant: "success" });
          }}
          onToggleMute={() => toggleMuteRoom(activeRoom.room_no)}
        />
      )}

      {/* New Conversation Modal (DM + Channel) */}
      <NewConversationModal
        open={newChatOpen}
        users={companyUsers}
        currentUserNo={user?.user_no ?? 0}
        onClose={() => setNewChatOpen(false)}
        onStartDirect={async (targetUserNo) => {
          await openDirectChat(targetUserNo);
          setMobileShowList(false);
        }}
        onCreateChannel={async (payload) => {
          await createChannel(payload);
          toast({ title: `Created #${payload.name}`, variant: "success" });
          setMobileShowList(false);
        }}
      />

      {/* Image Lightbox */}
      {lightboxImage && (
        <div
          onClick={() => setLightboxImage(null)}
          className="fixed inset-0 z-[80] bg-slate-950/80 backdrop-blur-md flex items-center justify-center p-6"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="relative max-w-4xl max-h-[85vh] flex flex-col items-center gap-3"
          >
            <img
              src={buildChatAttachmentUrl(lightboxImage.url)}
              alt={lightboxImage.name}
              className="max-h-[75vh] w-auto rounded-2xl shadow-2xl border border-white/15"
            />
            <div className="flex items-center gap-3 text-xs text-white/90">
              <span>{lightboxImage.name}</span>
              <button
                type="button"
                onClick={() => setLightboxImage(null)}
                className="rounded-lg bg-white/15 hover:bg-white/25 px-3 py-1 font-semibold"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
