"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import {
  ChevronDown,
  Hash,
  Lock,
  Maximize2,
  X,
} from "lucide-react";
import { APPLE_POPOVER_VARIANTS } from "@/config/motion";
import { useRealtime } from "@/providers/RealtimeProvider";
import ChatComposer from "./components/ChatComposer";
import ChatMessageBubble from "./components/ChatMessageBubble";
import { ChatAvatar } from "./components/PresenceDot";
import type { ChatMessage } from "./types";

export default function LiveChatDock() {
  const pathname = usePathname();
  const {
    user,
    connected,
    onlineUsers,
    rooms,
    companyUsers,
    activeRoomNo,
    selectRoom,
    messagesByRoom,
    typingByRoom,
    dockOpen,
    setDockOpen,
    loadRoomMessages,
    sendMessage,
    editMessage,
    deleteMessage,
    toggleReaction,
    togglePin,
    sendTyping,
  } = useRealtime();

  const [roomDropdownOpen, setRoomDropdownOpen] = useState(false);
  const [replyTo, setReplyTo] = useState<ChatMessage | null>(null);
  const feedRef = useRef<HTMLDivElement>(null);

  const isOnFullChatPage = pathname.startsWith("/chat");

  const activeRoom = useMemo(
    () => rooms.find((r) => r.room_no === activeRoomNo) || rooms[0] || null,
    [activeRoomNo, rooms]
  );

  const messages = useMemo(
    () => (activeRoom ? messagesByRoom[activeRoom.room_no] || [] : []),
    [activeRoom, messagesByRoom]
  );

  const typers = useMemo(
    () => (activeRoom ? typingByRoom[activeRoom.room_no] || [] : []),
    [activeRoom, typingByRoom]
  );

  useEffect(() => {
    if (dockOpen && activeRoom && !messagesByRoom[activeRoom.room_no]) {
      void loadRoomMessages(activeRoom.room_no);
    }
  }, [activeRoom, dockOpen, loadRoomMessages, messagesByRoom]);

  useEffect(() => {
    if (!dockOpen) return;
    const el = feedRef.current;
    if (el) {
      requestAnimationFrame(() => {
        el.scrollTop = el.scrollHeight;
      });
    }
  }, [dockOpen, messages.length, activeRoom?.room_no]);

  if (isOnFullChatPage || !user) return null;

  return (
    <AnimatePresence>
      {dockOpen && (
        <motion.div
          variants={APPLE_POPOVER_VARIANTS}
          initial="hidden"
          animate="visible"
          exit="exit"
          className="fixed bottom-4 right-4 z-40 w-[370px] sm:w-[400px] h-[540px] max-h-[calc(100vh-92px)] rounded-2xl glass-elevated overflow-hidden flex flex-col origin-bottom-right will-change-transform"
        >
          <div className="top-sheen" />

          {/* Clean Dock Header */}
          <div className="px-3.5 py-2.5 border-b border-slate-200/75 dark:border-emerald-300/[0.10] bg-white/90 dark:bg-[#061813]/90 flex items-center justify-between gap-2">
            <div className="relative min-w-0 flex-1">
              <button
                type="button"
                onClick={() => setRoomDropdownOpen((p) => !p)}
                className="flex items-center gap-2.5 max-w-full rounded-xl px-2 py-1 hover:bg-slate-100 dark:hover:bg-emerald-300/10 transition"
              >
                {activeRoom?.room_type === "direct" ? (
                  <ChatAvatar
                    name={activeRoom.display_name}
                    avatarUrl={activeRoom.dm_peer?.avatar_url}
                    presence={activeRoom.dm_peer?.presence || "offline"}
                    isBot={activeRoom.dm_peer?.role === "bot"}
                    size="sm"
                  />
                ) : (
                  <span className="h-7 w-7 rounded-lg bg-indigo-50 dark:bg-emerald-500/15 text-indigo-600 dark:text-emerald-300 flex items-center justify-center shrink-0">
                    {activeRoom?.is_private ? (
                      <Lock className="h-3.5 w-3.5" />
                    ) : (
                      <Hash className="h-3.5 w-3.5" />
                    )}
                  </span>
                )}

                <div className="min-w-0 text-left">
                  <div className="flex items-center gap-1 text-xs font-bold text-slate-900 dark:text-emerald-50 truncate">
                    <span className="truncate">
                      {activeRoom ? activeRoom.display_name : "Messages"}
                    </span>
                    <ChevronDown className="h-3 w-3 shrink-0 opacity-60" />
                  </div>
                  <div className="flex items-center gap-1.5 text-[10.5px] text-slate-500 dark:text-emerald-200/60">
                    <span
                      className={`h-1.5 w-1.5 rounded-full ${
                        connected ? "bg-emerald-500 dark:bg-emerald-400" : "bg-amber-400"
                      }`}
                    />
                    <span>{connected ? `${onlineUsers} active` : "Connecting..."}</span>
                  </div>
                </div>
              </button>

              {roomDropdownOpen && (
                <div className="absolute left-0 top-full mt-1.5 w-64 rounded-xl glass-elevated p-1.5 z-30 max-h-60 overflow-y-auto space-y-0.5 shadow-xl">
                  {rooms.map((r) => (
                    <button
                      key={r.room_no}
                      type="button"
                      onClick={() => {
                        selectRoom(r.room_no);
                        setRoomDropdownOpen(false);
                        setReplyTo(null);
                      }}
                      className={`w-full flex items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-left text-xs transition ${
                        activeRoom?.room_no === r.room_no
                          ? "bg-indigo-50 dark:bg-emerald-500/20 text-indigo-700 dark:text-emerald-100 font-semibold"
                          : "text-slate-700 dark:text-emerald-100/80 hover:bg-slate-100 dark:hover:bg-emerald-300/10"
                      }`}
                    >
                      <span className="truncate">
                        {r.room_type === "direct" ? r.display_name : `#${r.display_name}`}
                      </span>
                      {r.unread_count > 0 && !r.is_muted && (
                        <span className="rounded-full bg-indigo-600 dark:bg-emerald-500 px-1.5 py-0.5 text-[9.5px] font-bold text-white">
                          {r.unread_count}
                        </span>
                      )}
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div className="flex items-center gap-1 shrink-0">
              <Link
                href={activeRoom ? `/chat?room=${activeRoom.room_no}` : "/chat"}
                onClick={() => setDockOpen(false)}
                title="Open full screen"
                className="h-7 w-7 rounded-lg text-slate-500 dark:text-emerald-200/70 hover:text-indigo-600 dark:hover:text-emerald-200 hover:bg-slate-100 dark:hover:bg-emerald-300/10 flex items-center justify-center transition"
              >
                <Maximize2 className="h-3.5 w-3.5" />
              </Link>
              <button
                type="button"
                onClick={() => setDockOpen(false)}
                title="Close"
                className="h-7 w-7 rounded-lg text-slate-500 dark:text-emerald-200/70 hover:text-slate-900 dark:hover:text-emerald-50 hover:bg-slate-100 dark:hover:bg-emerald-300/10 flex items-center justify-center transition"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>

          {/* Messages */}
          <div
            ref={feedRef}
            className="flex-1 overflow-y-auto px-3 py-3 bg-slate-50/45 dark:bg-[#061611]/75"
          >
            {messages.length === 0 ? (
              <div className="h-full flex items-center justify-center text-center px-6 text-xs text-slate-400 dark:text-emerald-200/55">
                Start the conversation...
              </div>
            ) : (
              messages.map((msg, i) => {
                const prev = i > 0 ? messages[i - 1] : null;
                const groupedWithPrev =
                  !!prev &&
                  prev.message_type !== "system" &&
                  msg.message_type !== "system" &&
                  prev.sender_user_no === msg.sender_user_no;
                return (
                  <ChatMessageBubble
                    key={msg.client_temp_id || msg.message_no}
                    message={msg}
                    currentUserNo={user.user_no}
                    isAdmin={(user.role || "").toLowerCase() === "admin"}
                    compact
                    groupedWithPrev={groupedWithPrev}
                    onReply={setReplyTo}
                    onEdit={editMessage}
                    onDelete={deleteMessage}
                    onToggleReaction={toggleReaction}
                    onTogglePin={togglePin}
                  />
                );
              })
            )}

            {typers.length > 0 && (
              <div className="mt-2 pl-9">
                <span className="inline-flex items-center gap-1.5 rounded-2xl bg-white dark:bg-[#0b231c] border border-slate-200/80 dark:border-emerald-300/12 px-3 py-1.5 text-[10.5px] text-slate-500 dark:text-emerald-200/70">
                  {typers.map((t) => t.full_name.split(" ")[0]).join(", ")} typing...
                </span>
              </div>
            )}
          </div>

          {/* Clean Compact Composer */}
          {activeRoom && (
            <ChatComposer
              roomName={
                activeRoom.room_type === "direct"
                  ? activeRoom.display_name
                  : `#${activeRoom.display_name}`
              }
              companyUsers={companyUsers}
              replyTo={replyTo}
              compact
              onCancelReply={() => setReplyTo(null)}
              onTyping={(isTyping) => sendTyping(activeRoom.room_no, isTyping)}
              onSend={(payload) => sendMessage(activeRoom.room_no, payload)}
            />
          )}
        </motion.div>
      )}
    </AnimatePresence>
  );
}
