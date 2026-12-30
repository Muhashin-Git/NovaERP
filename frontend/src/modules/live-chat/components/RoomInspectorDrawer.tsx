"use client";

import React, { useMemo, useState } from "react";
import {
  Bell,
  BellOff,
  Check,
  FileText,
  Hash,
  Lock,
  MessageSquare,
  Pencil,
  Pin,
  UserPlus,
  X,
} from "lucide-react";
import { buildChatAttachmentUrl } from "../api";
import { ChatAvatar } from "./PresenceDot";
import type { ChatMessage, ChatRoom, ChatUser } from "../types";

interface RoomInspectorDrawerProps {
  room: ChatRoom;
  messages: ChatMessage[];
  companyUsers: ChatUser[];
  currentUserNo: number;
  onClose: () => void;
  onJumpToMessage: (messageNo: number) => void;
  onTogglePin: (messageNo: number) => Promise<void>;
  onStartDirectChat: (userNo: number) => Promise<void>;
  onAddMembers: (userNos: number[]) => Promise<void>;
  onUpdateRoom: (payload: { description?: string }) => Promise<void>;
  onToggleMute: () => Promise<void>;
}

export default function RoomInspectorDrawer({
  room,
  messages,
  companyUsers,
  currentUserNo,
  onClose,
  onJumpToMessage,
  onTogglePin,
  onStartDirectChat,
  onAddMembers,
  onUpdateRoom,
  onToggleMute,
}: RoomInspectorDrawerProps) {
  const [editingDesc, setEditingDesc] = useState(false);
  const [descDraft, setDescDraft] = useState(room.description || "");
  const [savingDesc, setSavingDesc] = useState(false);
  const [showAddPicker, setShowAddPicker] = useState(false);

  const pinnedMessages = useMemo(
    () => messages.filter((m) => m.is_pinned && !m.is_deleted),
    [messages]
  );

  const sharedFiles = useMemo(
    () =>
      messages
        .filter((m) => !m.is_deleted && m.attachments.length > 0)
        .flatMap((m) =>
          m.attachments.map((att) => ({
            ...att,
            senderName: m.sender.full_name,
          }))
        )
        .reverse(),
    [messages]
  );

  const memberIds = useMemo(() => new Set(room.members.map((m) => m.user_no)), [room.members]);
  const nonMembers = useMemo(
    () => companyUsers.filter((u) => !memberIds.has(u.user_no)),
    [companyUsers, memberIds]
  );

  const handleSaveDesc = async () => {
    setSavingDesc(true);
    try {
      await onUpdateRoom({ description: descDraft });
      setEditingDesc(false);
    } finally {
      setSavingDesc(false);
    }
  };

  return (
    <aside className="w-72 xl:w-80 shrink-0 border-l border-slate-200/80 dark:border-emerald-300/[0.10] bg-white/90 dark:bg-[#051410]/90 backdrop-blur-xl flex flex-col min-h-0">
      {/* Header */}
      <div className="px-4 py-3 border-b border-slate-200/75 dark:border-emerald-300/[0.10] flex items-center justify-between">
        <span className="text-xs font-bold text-slate-900 dark:text-emerald-50">
          Conversation Info
        </span>
        <button
          type="button"
          onClick={onClose}
          className="h-7 w-7 rounded-full text-slate-400 hover:text-slate-700 dark:hover:text-emerald-100 hover:bg-slate-100 dark:hover:bg-emerald-300/10 flex items-center justify-center"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* Single Clean Scrollable Body */}
      <div className="flex-1 overflow-y-auto p-4 space-y-5">
        {/* Profile Summary */}
        <div className="flex flex-col items-center text-center space-y-2">
          {room.room_type === "direct" ? (
            <ChatAvatar
              name={room.display_name}
              avatarUrl={room.dm_peer?.avatar_url}
              presence={room.dm_peer?.presence || "offline"}
              isBot={room.dm_peer?.role === "bot"}
              size="lg"
            />
          ) : (
            <div className="h-12 w-12 rounded-2xl bg-indigo-50 dark:bg-emerald-500/15 border border-indigo-200/75 dark:border-emerald-400/25 text-indigo-600 dark:text-emerald-300 flex items-center justify-center">
              {room.is_private ? <Lock className="h-5 w-5" /> : <Hash className="h-5 w-5" />}
            </div>
          )}

          <div>
            <h4 className="text-sm font-bold text-slate-900 dark:text-emerald-50">
              {room.room_type === "direct" ? room.display_name : `#${room.display_name}`}
            </h4>
            {room.room_type === "direct" ? (
              <p className="text-xs text-slate-400 dark:text-emerald-200/55 capitalize mt-0.5">
                {room.dm_peer?.presence || "offline"}
              </p>
            ) : editingDesc ? (
              <div className="mt-2 space-y-1.5 text-left">
                <textarea
                  rows={2}
                  value={descDraft}
                  onChange={(e) => setDescDraft(e.target.value)}
                  className="w-full rounded-xl border border-indigo-300 dark:border-emerald-400/40 bg-white dark:bg-[#04110d] px-2.5 py-1.5 text-xs text-slate-900 dark:text-emerald-50 focus:outline-none"
                />
                <div className="flex justify-end gap-1.5">
                  <button
                    type="button"
                    onClick={() => setEditingDesc(false)}
                    className="rounded-lg px-2 py-1 text-[11px] text-slate-500 hover:bg-slate-100 dark:hover:bg-emerald-300/10"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    disabled={savingDesc}
                    onClick={() => void handleSaveDesc()}
                    className="inline-flex items-center gap-1 rounded-lg bg-indigo-600 dark:bg-emerald-600 px-2.5 py-1 text-[11px] font-semibold text-white"
                  >
                    <Check className="h-3 w-3" /> Save
                  </button>
                </div>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setDescDraft(room.description || "");
                  setEditingDesc(true);
                }}
                className="group mt-1 inline-flex items-center gap-1 text-xs text-slate-500 dark:text-emerald-200/65 hover:text-slate-800 dark:hover:text-emerald-100"
              >
                <span>{room.description || "Add a description"}</span>
                <Pencil className="h-3 w-3 opacity-0 group-hover:opacity-70 transition" />
              </button>
            )}
          </div>

          <button
            type="button"
            onClick={() => void onToggleMute()}
            className="inline-flex items-center gap-1.5 rounded-full border border-slate-200/85 dark:border-emerald-300/15 bg-slate-50 dark:bg-emerald-300/[0.05] px-3.5 py-1.5 text-xs font-semibold text-slate-700 dark:text-emerald-100 hover:bg-slate-100 dark:hover:bg-emerald-300/10 transition"
          >
            {room.is_muted ? (
              <>
                <BellOff className="h-3.5 w-3.5 text-amber-500" />
                Muted
              </>
            ) : (
              <>
                <Bell className="h-3.5 w-3.5 text-indigo-500 dark:text-emerald-300" />
                Notifications On
              </>
            )}
          </button>
        </div>

        {/* Pinned Messages */}
        <section className="space-y-2 pt-3 border-t border-slate-200/70 dark:border-emerald-300/[0.09]">
          <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-wider text-slate-400 dark:text-emerald-200/55">
            <span className="inline-flex items-center gap-1.5">
              <Pin className="h-3 w-3 text-amber-500" />
              Pinned ({pinnedMessages.length})
            </span>
          </div>
          {pinnedMessages.length === 0 ? (
            <p className="text-xs text-slate-400 dark:text-emerald-200/45">
              No pinned messages yet.
            </p>
          ) : (
            <div className="space-y-1.5">
              {pinnedMessages.map((m) => (
                <div
                  key={m.message_no}
                  className="rounded-xl border border-slate-200/80 dark:border-emerald-300/12 bg-slate-50/75 dark:bg-emerald-300/[0.04] p-2.5 space-y-1"
                >
                  <div className="flex items-center justify-between gap-2 text-[11px]">
                    <span className="font-semibold text-slate-800 dark:text-emerald-50 truncate">
                      {m.sender.full_name}
                    </span>
                    <button
                      type="button"
                      onClick={() => void onTogglePin(m.message_no)}
                      className="text-[10px] text-slate-400 hover:text-rose-500"
                    >
                      Unpin
                    </button>
                  </div>
                  <button
                    type="button"
                    onClick={() => onJumpToMessage(m.message_no)}
                    className="block text-left text-xs text-slate-600 dark:text-emerald-100/80 line-clamp-2 hover:text-indigo-600 dark:hover:text-emerald-300 transition"
                  >
                    {m.body}
                  </button>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Members */}
        {room.room_type !== "direct" && (
          <section className="space-y-2 pt-3 border-t border-slate-200/70 dark:border-emerald-300/[0.09]">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400 dark:text-emerald-200/55">
                Members ({room.member_count})
              </span>
              {nonMembers.length > 0 && (
                <button
                  type="button"
                  onClick={() => setShowAddPicker((p) => !p)}
                  className="inline-flex items-center gap-1 text-[11px] font-semibold text-indigo-600 dark:text-emerald-300 hover:underline"
                >
                  <UserPlus className="h-3 w-3" /> Add
                </button>
              )}
            </div>

            {showAddPicker && nonMembers.length > 0 && (
              <div className="rounded-xl border border-indigo-200/80 dark:border-emerald-400/25 bg-indigo-50/50 dark:bg-emerald-500/10 p-1.5 space-y-1">
                {nonMembers.map((u) => (
                  <button
                    key={u.user_no}
                    type="button"
                    onClick={async () => {
                      await onAddMembers([u.user_no]);
                      setShowAddPicker(false);
                    }}
                    className="w-full flex items-center justify-between rounded-lg px-2 py-1.5 text-left text-xs hover:bg-white/80 dark:hover:bg-emerald-500/20 transition"
                  >
                    <span className="truncate font-medium text-slate-800 dark:text-emerald-50">
                      {u.full_name}
                    </span>
                    <span className="text-[10.5px] font-semibold text-indigo-600 dark:text-emerald-300">
                      + Add
                    </span>
                  </button>
                ))}
              </div>
            )}

            <div className="space-y-1">
              {room.members.map((member) => (
                <div
                  key={member.user_no}
                  className="flex items-center justify-between gap-2 rounded-xl px-2 py-1.5 hover:bg-slate-100/80 dark:hover:bg-emerald-300/[0.06] transition"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <ChatAvatar
                      name={member.full_name}
                      avatarUrl={member.avatar_url}
                      presence={member.presence}
                      isBot={member.role === "bot"}
                      size="sm"
                    />
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-slate-800 dark:text-emerald-50 truncate">
                        {member.full_name}
                        {member.user_no === currentUserNo && (
                          <span className="ml-1 text-[10px] font-normal text-slate-400">(you)</span>
                        )}
                      </div>
                      <div className="text-[10.5px] text-slate-400 dark:text-emerald-200/50 capitalize">
                        {member.presence}
                      </div>
                    </div>
                  </div>
                  {member.user_no !== currentUserNo && (
                    <button
                      type="button"
                      onClick={() => void onStartDirectChat(member.user_no)}
                      title={`Message ${member.full_name}`}
                      className="h-7 w-7 rounded-full text-slate-400 hover:text-indigo-600 dark:hover:text-emerald-300 hover:bg-indigo-50 dark:hover:bg-emerald-500/15 flex items-center justify-center shrink-0"
                    >
                      <MessageSquare className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              ))}
            </div>
          </section>
        )}

        {/* Shared Files */}
        <section className="space-y-2 pt-3 border-t border-slate-200/70 dark:border-emerald-300/[0.09]">
          <span className="block text-[11px] font-bold uppercase tracking-wider text-slate-400 dark:text-emerald-200/55">
            Shared Files ({sharedFiles.length})
          </span>
          {sharedFiles.length === 0 ? (
            <p className="text-xs text-slate-400 dark:text-emerald-200/45">
              Files and images shared here will appear in this list.
            </p>
          ) : (
            <div className="space-y-1.5">
              {sharedFiles.slice(0, 8).map((f) => (
                <a
                  key={f.id}
                  href={buildChatAttachmentUrl(f.url)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center gap-2.5 rounded-xl border border-slate-200/75 dark:border-emerald-300/12 bg-slate-50/75 dark:bg-emerald-300/[0.04] px-2.5 py-2 hover:border-indigo-300 dark:hover:border-emerald-400/35 transition"
                >
                  <FileText className="h-4 w-4 text-indigo-500 dark:text-emerald-300 shrink-0" />
                  <div className="min-w-0 flex-1">
                    <div className="text-xs font-medium text-slate-800 dark:text-emerald-50 truncate">
                      {f.name}
                    </div>
                    <div className="text-[10px] text-slate-400 dark:text-emerald-200/50 truncate">
                      {f.senderName}
                    </div>
                  </div>
                </a>
              ))}
            </div>
          )}
        </section>
      </div>
    </aside>
  );
}
