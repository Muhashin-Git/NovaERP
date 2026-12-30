"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  Check,
  CheckCheck,
  Clock,
  Copy,
  CornerUpLeft,
  Download,
  FileText,
  MoreHorizontal,
  Pencil,
  Pin,
  SmilePlus,
  Trash2,
  X,
} from "lucide-react";
import { buildChatAttachmentUrl } from "../api";
import { ChatAvatar } from "./PresenceDot";
import type { ChatAttachment, ChatMessage } from "../types";

const QUICK_EMOJIS = ["👍", "❤️", "😂", "🔥", "🎉", "✅"];

function formatClockTime(iso?: string | null): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
}

function formatBytes(bytes: number): string {
  if (!bytes) return "0 B";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function renderMessageText(text: string, isMine: boolean) {
  const tokenRegex = /(https?:\/\/[^\s]+|@[a-zA-Z0-9._-]+)/g;
  const parts = text.split(tokenRegex);
  return parts.map((part, idx) => {
    if (/^https?:\/\//.test(part)) {
      return (
        <a
          key={idx}
          href={part}
          target="_blank"
          rel="noopener noreferrer"
          className={`underline underline-offset-2 break-all transition-opacity hover:opacity-80 ${
            isMine ? "text-white font-medium" : "text-indigo-600 dark:text-emerald-300"
          }`}
        >
          {part}
        </a>
      );
    }
    if (part.startsWith("@") && part.length > 1) {
      return (
        <span
          key={idx}
          className={`inline-flex items-center rounded px-1 font-semibold ${
            isMine
              ? "bg-white/20 text-white"
              : "bg-indigo-100/90 dark:bg-emerald-400/20 text-indigo-700 dark:text-emerald-200"
          }`}
        >
          {part}
        </span>
      );
    }
    return <React.Fragment key={idx}>{part}</React.Fragment>;
  });
}

interface ChatMessageBubbleProps {
  message: ChatMessage;
  currentUserNo: number;
  isAdmin: boolean;
  compact?: boolean;
  groupedWithPrev?: boolean;
  highlighted?: boolean;
  onReply: (message: ChatMessage) => void;
  onEdit: (messageNo: number, body: string) => Promise<void>;
  onDelete: (messageNo: number) => Promise<void>;
  onToggleReaction: (messageNo: number, emoji: string) => Promise<void>;
  onTogglePin: (messageNo: number) => Promise<void>;
  onJumpToMessage?: (messageNo: number) => void;
  onPreviewImage?: (attachment: ChatAttachment) => void;
}

export default function ChatMessageBubble({
  message,
  currentUserNo,
  isAdmin,
  compact = false,
  groupedWithPrev = false,
  highlighted = false,
  onReply,
  onEdit,
  onDelete,
  onToggleReaction,
  onTogglePin,
  onJumpToMessage,
  onPreviewImage,
}: ChatMessageBubbleProps) {
  const [editing, setEditing] = useState(false);
  const [editDraft, setEditDraft] = useState(message.body);
  const [savingEdit, setSavingEdit] = useState(false);
  const [emojiMenuOpen, setEmojiMenuOpen] = useState(false);
  const [moreMenuOpen, setMoreMenuOpen] = useState(false);

  const actionsRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!emojiMenuOpen && !moreMenuOpen) return;
    const onOutside = (e: MouseEvent) => {
      if (actionsRef.current && !actionsRef.current.contains(e.target as Node)) {
        setEmojiMenuOpen(false);
        setMoreMenuOpen(false);
      }
    };
    document.addEventListener("mousedown", onOutside);
    return () => document.removeEventListener("mousedown", onOutside);
  }, [emojiMenuOpen, moreMenuOpen]);

  const isMine = message.sender_user_no === currentUserNo;
  const canDelete = isMine || isAdmin;

  if (message.message_type === "system") {
    return (
      <div className="my-3 flex justify-center px-4">
        <span className="rounded-full bg-slate-100/90 dark:bg-emerald-300/[0.07] border border-slate-200/70 dark:border-emerald-300/[0.10] px-3 py-1 text-[11px] font-medium text-slate-500 dark:text-emerald-200/70 text-center">
          {message.body}
        </span>
      </div>
    );
  }

  const handleSaveEdit = async () => {
    const trimmed = editDraft.trim();
    if (!trimmed || trimmed === message.body) {
      setEditing(false);
      return;
    }
    setSavingEdit(true);
    try {
      await onEdit(message.message_no, trimmed);
      setEditing(false);
    } finally {
      setSavingEdit(false);
    }
  };

  return (
    <div
      id={`chat-msg-${message.message_no}`}
      className={`group relative flex items-end gap-2 px-1 transition-colors rounded-2xl ${
        isMine ? "justify-end" : "justify-start"
      } ${groupedWithPrev ? "mt-1" : "mt-3.5"} ${
        highlighted ? "bg-indigo-50/90 dark:bg-emerald-400/15 py-1.5 -mx-1 px-2" : ""
      }`}
    >
      {/* Left Avatar (Incoming Messages Only) */}
      {!isMine && (
        <div className="w-7 shrink-0 self-end mb-0.5">
          {!groupedWithPrev ? (
            <ChatAvatar
              name={message.sender.full_name}
              avatarUrl={message.sender.avatar_url}
              presence={message.sender.presence}
              isBot={message.sender.role === "bot"}
              size="sm"
            />
          ) : (
            <div className="w-7" />
          )}
        </div>
      )}

      {/* Message Column */}
      <div
        className={`flex flex-col ${isMine ? "items-end" : "items-start"} ${
          compact ? "max-w-[82%]" : "max-w-[72%] sm:max-w-[66%]"
        }`}
      >
        {/* Sender Name for Incoming Group Start */}
        {!isMine && !groupedWithPrev && (
          <span className="ml-1 mb-1 inline-flex items-center gap-1.5 text-[11.5px] font-semibold text-slate-600 dark:text-emerald-200/80">
            <span>{message.sender.full_name}</span>
            {message.sender.role === "bot" && (
              <span className="rounded-full bg-indigo-100 dark:bg-emerald-500/20 px-1.5 py-0.2 text-[9px] font-bold uppercase tracking-wider text-indigo-700 dark:text-emerald-200">
                ERP Bot
              </span>
            )}
          </span>
        )}

        {/* Bubble + Side Hover Actions */}
        <div
          className={`relative flex items-center gap-1.5 ${
            isMine ? "flex-row-reverse" : "flex-row"
          }`}
        >
          {/* Main Bubble */}
          <div
            className={`relative rounded-2xl px-3.5 py-2 shadow-xs transition-all ${
              message.is_deleted
                ? "bg-slate-100/90 dark:bg-emerald-300/[0.05] border border-slate-200/75 dark:border-emerald-300/10 text-slate-400 dark:text-emerald-200/45 italic"
                : isMine
                ? "bg-gradient-to-br from-indigo-600 to-indigo-500 dark:from-[#006A4E] dark:to-emerald-600 text-white rounded-br-md shadow-[0_6px_18px_-8px_rgba(79,70,229,0.45)] dark:shadow-[0_6px_18px_-8px_rgba(0,106,78,0.65)]"
                : "bg-white dark:bg-[#0b231c] border border-slate-200/85 dark:border-emerald-300/[0.12] text-slate-800 dark:text-emerald-50 rounded-bl-md"
            }`}
          >
            {/* Pin Badge */}
            {message.is_pinned && !message.is_deleted && (
              <div
                className={`mb-1 inline-flex items-center gap-1 text-[10px] font-semibold ${
                  isMine ? "text-amber-200" : "text-amber-600 dark:text-amber-300"
                }`}
              >
                <Pin className="h-2.5 w-2.5" /> Pinned
              </div>
            )}

            {/* Quoted Reply inside Bubble */}
            {message.reply_to && !message.is_deleted && (
              <button
                type="button"
                onClick={() => onJumpToMessage?.(message.reply_to!.message_no)}
                className={`mb-2 w-full flex flex-col items-start rounded-xl border-l-2 px-2.5 py-1.5 text-left transition ${
                  isMine
                    ? "bg-white/15 border-white/70 hover:bg-white/20"
                    : "bg-slate-100/85 dark:bg-emerald-300/[0.07] border-indigo-500 dark:border-emerald-400 hover:bg-slate-200/70 dark:hover:bg-emerald-300/[0.12]"
                }`}
              >
                <span
                  className={`text-[10.5px] font-semibold ${
                    isMine ? "text-white/95" : "text-indigo-600 dark:text-emerald-300"
                  }`}
                >
                  {message.reply_to.sender_name}
                </span>
                <span
                  className={`text-[11px] line-clamp-1 ${
                    isMine ? "text-white/80" : "text-slate-500 dark:text-emerald-200/65"
                  }`}
                >
                  {message.reply_to.body}
                </span>
              </button>
            )}

            {/* Body / Editing / Deleted */}
            {message.is_deleted ? (
              <p className="text-xs">Message deleted</p>
            ) : editing ? (
              <div className="min-w-[220px] space-y-2">
                <textarea
                  value={editDraft}
                  onChange={(e) => setEditDraft(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && !e.shiftKey) {
                      e.preventDefault();
                      void handleSaveEdit();
                    } else if (e.key === "Escape") {
                      setEditing(false);
                      setEditDraft(message.body);
                    }
                  }}
                  rows={2}
                  autoFocus
                  className="w-full rounded-xl bg-white/95 dark:bg-[#051410] px-2.5 py-1.5 text-xs text-slate-900 dark:text-emerald-50 focus:outline-none"
                />
                <div className="flex items-center justify-end gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      setEditing(false);
                      setEditDraft(message.body);
                    }}
                    className="inline-flex items-center gap-1 rounded-lg bg-black/15 px-2 py-1 text-[11px] font-medium text-white hover:bg-black/25"
                  >
                    <X className="h-3 w-3" /> Cancel
                  </button>
                  <button
                    type="button"
                    disabled={savingEdit}
                    onClick={() => void handleSaveEdit()}
                    className="inline-flex items-center gap-1 rounded-lg bg-white px-2.5 py-1 text-[11px] font-semibold text-indigo-700 dark:text-emerald-800 hover:opacity-95 disabled:opacity-50"
                  >
                    <Check className="h-3 w-3" /> Save
                  </button>
                </div>
              </div>
            ) : (
              <>
                {message.body && (
                  <div className="text-[13.5px] leading-[1.45] whitespace-pre-wrap break-words">
                    {renderMessageText(message.body, isMine)}
                  </div>
                )}

                {/* Attachments */}
                {message.attachments.length > 0 && (
                  <div className={`${message.body ? "mt-2" : ""} flex flex-col gap-1.5`}>
                    {message.attachments.map((att) => {
                      const fullUrl = buildChatAttachmentUrl(att.url);
                      if (att.is_image) {
                        return (
                          <button
                            key={att.id}
                            type="button"
                            onClick={() => onPreviewImage?.(att)}
                            className="overflow-hidden rounded-xl border border-black/10 dark:border-white/10 max-w-[260px] block"
                          >
                            <img
                              src={fullUrl}
                              alt={att.name}
                              className="max-h-56 w-auto object-cover hover:scale-[1.02] transition-transform"
                            />
                          </button>
                        );
                      }
                      return (
                        <a
                          key={att.id}
                          href={fullUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          download={att.name}
                          className={`inline-flex items-center gap-2.5 rounded-xl px-2.5 py-2 transition ${
                            isMine
                              ? "bg-white/15 hover:bg-white/25 text-white"
                              : "bg-slate-100/90 dark:bg-emerald-300/[0.08] hover:bg-slate-200/80 dark:hover:bg-emerald-300/[0.14] text-slate-800 dark:text-emerald-50"
                          }`}
                        >
                          <FileText className="h-4 w-4 shrink-0 opacity-85" />
                          <span className="min-w-0 flex-1">
                            <span className="block text-xs font-semibold truncate max-w-[180px]">
                              {att.name}
                            </span>
                            <span className="block text-[10px] opacity-75">
                              {formatBytes(att.size)}
                            </span>
                          </span>
                          <Download className="h-3.5 w-3.5 shrink-0 opacity-80" />
                        </a>
                      );
                    })}
                  </div>
                )}

                {/* Compact Timestamp + Read Receipt inside Bubble */}
                <div
                  className={`mt-1 flex items-center justify-end gap-1 text-[10px] select-none ${
                    isMine ? "text-white/75" : "text-slate-400 dark:text-emerald-200/50"
                  }`}
                >
                  {message.is_edited && <span>Edited ·</span>}
                  <span className="tabular-nums">{formatClockTime(message.created_at)}</span>
                  {isMine && (
                    <span
                      title={
                        message.pending
                          ? "Sending..."
                          : message.read_by.length > 0
                          ? `Seen by ${message.read_by.map((r) => r.full_name).join(", ")}`
                          : "Delivered"
                      }
                    >
                      {message.pending ? (
                        <Clock className="h-3 w-3 opacity-80" />
                      ) : message.read_by.length > 0 ? (
                        <CheckCheck className="h-3.5 w-3.5 text-sky-200 dark:text-emerald-200" />
                      ) : (
                        <Check className="h-3 w-3 opacity-80" />
                      )}
                    </span>
                  )}
                </div>
              </>
            )}
          </div>

          {/* Minimal Hover Action Strip (3 icons) */}
          {!message.is_deleted && !message.pending && !editing && (
            <div
              ref={actionsRef}
              className={`relative flex items-center gap-0.5 transition-opacity ${
                emojiMenuOpen || moreMenuOpen
                  ? "opacity-100"
                  : "opacity-0 group-hover:opacity-100 focus-within:opacity-100"
              }`}
            >
              <button
                type="button"
                onClick={() => {
                  setEmojiMenuOpen((p) => !p);
                  setMoreMenuOpen(false);
                }}
                title="React"
                className="h-7 w-7 rounded-full text-slate-400 dark:text-emerald-200/60 hover:text-indigo-600 dark:hover:text-emerald-300 hover:bg-slate-200/70 dark:hover:bg-emerald-300/10 flex items-center justify-center transition"
              >
                <SmilePlus className="h-3.5 w-3.5" />
              </button>

              <button
                type="button"
                onClick={() => onReply(message)}
                title="Reply"
                className="h-7 w-7 rounded-full text-slate-400 dark:text-emerald-200/60 hover:text-indigo-600 dark:hover:text-emerald-300 hover:bg-slate-200/70 dark:hover:bg-emerald-300/10 flex items-center justify-center transition"
              >
                <CornerUpLeft className="h-3.5 w-3.5" />
              </button>

              <button
                type="button"
                onClick={() => {
                  setMoreMenuOpen((p) => !p);
                  setEmojiMenuOpen(false);
                }}
                title="More actions"
                className="h-7 w-7 rounded-full text-slate-400 dark:text-emerald-200/60 hover:text-indigo-600 dark:hover:text-emerald-300 hover:bg-slate-200/70 dark:hover:bg-emerald-300/10 flex items-center justify-center transition"
              >
                <MoreHorizontal className="h-3.5 w-3.5" />
              </button>

              {/* Floating Quick Emoji Pill */}
              {emojiMenuOpen && (
                <div
                  className={`absolute bottom-full mb-1.5 z-30 flex items-center gap-0.5 rounded-full glass-elevated px-1.5 py-1 shadow-lg ${
                    isMine ? "right-0" : "left-0"
                  }`}
                >
                  {QUICK_EMOJIS.map((emoji) => (
                    <button
                      key={emoji}
                      type="button"
                      onClick={() => {
                        setEmojiMenuOpen(false);
                        void onToggleReaction(message.message_no, emoji);
                      }}
                      className="h-7 w-7 rounded-full hover:bg-slate-100 dark:hover:bg-emerald-300/15 hover:scale-110 flex items-center justify-center text-sm transition"
                    >
                      {emoji}
                    </button>
                  ))}
                </div>
              )}

              {/* Compact More Menu */}
              {moreMenuOpen && (
                <div
                  className={`absolute bottom-full mb-1.5 w-36 z-30 rounded-xl glass-elevated p-1 shadow-xl ${
                    isMine ? "right-0" : "left-0"
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => {
                      setMoreMenuOpen(false);
                      navigator.clipboard?.writeText(message.body).catch(() => {});
                    }}
                    className="w-full flex items-center gap-2 rounded-lg px-2.5 py-1.5 text-xs font-medium text-slate-700 dark:text-emerald-100 hover:bg-slate-100 dark:hover:bg-emerald-300/10"
                  >
                    <Copy className="h-3.5 w-3.5 opacity-70" /> Copy text
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setMoreMenuOpen(false);
                      void onTogglePin(message.message_no);
                    }}
                    className="w-full flex items-center gap-2 rounded-lg px-2.5 py-1.5 text-xs font-medium text-slate-700 dark:text-emerald-100 hover:bg-slate-100 dark:hover:bg-emerald-300/10"
                  >
                    <Pin className="h-3.5 w-3.5 opacity-70" />
                    {message.is_pinned ? "Unpin" : "Pin"}
                  </button>
                  {isMine && (
                    <button
                      type="button"
                      onClick={() => {
                        setMoreMenuOpen(false);
                        setEditDraft(message.body);
                        setEditing(true);
                      }}
                      className="w-full flex items-center gap-2 rounded-lg px-2.5 py-1.5 text-xs font-medium text-slate-700 dark:text-emerald-100 hover:bg-slate-100 dark:hover:bg-emerald-300/10"
                    >
                      <Pencil className="h-3.5 w-3.5 opacity-70" /> Edit
                    </button>
                  )}
                  {canDelete && (
                    <button
                      type="button"
                      onClick={() => {
                        setMoreMenuOpen(false);
                        void onDelete(message.message_no);
                      }}
                      className="w-full flex items-center gap-2 rounded-lg px-2.5 py-1.5 text-xs font-medium text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-500/15"
                    >
                      <Trash2 className="h-3.5 w-3.5" /> Delete
                    </button>
                  )}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Reaction Pills Underneath Bubble */}
        {message.reactions.length > 0 && !message.is_deleted && (
          <div className={`mt-1 flex flex-wrap gap-1 ${isMine ? "justify-end" : "justify-start"}`}>
            {message.reactions.map((r) => {
              const reactedByMe = r.user_nos.includes(currentUserNo);
              return (
                <button
                  key={r.emoji}
                  type="button"
                  title={r.users.join(", ")}
                  onClick={() => void onToggleReaction(message.message_no, r.emoji)}
                  className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-medium shadow-2xs transition ${
                    reactedByMe
                      ? "bg-indigo-50 dark:bg-emerald-500/20 border-indigo-300 dark:border-emerald-400/45 text-indigo-700 dark:text-emerald-100"
                      : "bg-white dark:bg-[#0a211b] border-slate-200/85 dark:border-emerald-300/15 text-slate-600 dark:text-emerald-100/80 hover:border-indigo-300 dark:hover:border-emerald-400/35"
                  }`}
                >
                  <span>{r.emoji}</span>
                  <span className="tabular-nums text-[10px] font-semibold">{r.count}</span>
                </button>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
