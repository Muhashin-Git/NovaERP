"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowUp,
  CornerUpLeft,
  FileText,
  Loader2,
  Paperclip,
  Smile,
  Upload,
  X,
} from "lucide-react";
import { uploadChatAttachment } from "../api";
import { useToast } from "@/providers/ToastProvider";
import type { ChatAttachment, ChatMessage, ChatUser, SendMessagePayload } from "../types";

const EMOJI_PALETTE = [
  "👍", "❤️", "😂", "🔥", "🎉", "✅",
  "👏", "🙏", "😊", "🤝", "💡", "⚡",
  "👀", "✨", "📦", "📊", "🚀", "🙌",
];

interface ChatComposerProps {
  roomName: string;
  companyUsers: ChatUser[];
  replyTo: ChatMessage | null;
  compact?: boolean;
  disabled?: boolean;
  onCancelReply: () => void;
  onTyping: (isTyping: boolean) => void;
  onSend: (payload: SendMessagePayload) => Promise<void>;
}

export default function ChatComposer({
  roomName,
  companyUsers,
  replyTo,
  compact = false,
  disabled = false,
  onCancelReply,
  onTyping,
  onSend,
}: ChatComposerProps) {
  const { toast } = useToast();
  const [text, setText] = useState("");
  const [attachments, setAttachments] = useState<ChatAttachment[]>([]);
  const [uploading, setUploading] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [emojiOpen, setEmojiOpen] = useState(false);

  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const emojiRef = useRef<HTMLDivElement>(null);
  const typingTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (replyTo) textareaRef.current?.focus();
  }, [replyTo]);

  useEffect(() => {
    if (!emojiOpen) return;
    const onOutside = (e: MouseEvent) => {
      if (emojiRef.current && !emojiRef.current.contains(e.target as Node)) {
        setEmojiOpen(false);
      }
    };
    document.addEventListener("mousedown", onOutside);
    return () => document.removeEventListener("mousedown", onOutside);
  }, [emojiOpen]);

  useEffect(() => {
    return () => {
      if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);
    };
  }, []);

  // Auto-resize textarea height cleanly
  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, compact ? 96 : 128)}px`;
  }, [text, compact]);

  // Detect active @mention query
  const mentionQuery = useMemo(() => {
    const match = text.match(/(?:^|\s)@([a-zA-Z0-9._-]{0,24})$/);
    return match ? match[1].toLowerCase() : null;
  }, [text]);

  const matchedUsers = useMemo(() => {
    if (mentionQuery === null) return [];
    return companyUsers
      .filter(
        (u) =>
          u.full_name.toLowerCase().includes(mentionQuery) ||
          u.email.toLowerCase().includes(mentionQuery)
      )
      .slice(0, 5);
  }, [companyUsers, mentionQuery]);

  const triggerTyping = (hasText: boolean) => {
    if (!hasText) {
      onTyping(false);
      if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);
      return;
    }
    onTyping(true);
    if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);
    typingTimeoutRef.current = setTimeout(() => onTyping(false), 2400);
  };

  const handleFiles = async (files: FileList | File[]) => {
    const list = Array.from(files).slice(0, 4);
    if (!list.length) return;
    setUploading(true);
    try {
      const uploaded: ChatAttachment[] = [];
      for (const file of list) {
        uploaded.push(await uploadChatAttachment(file));
      }
      setAttachments((prev) => [...prev, ...uploaded]);
    } catch (err: unknown) {
      toast({
        title: "Upload failed",
        description: err instanceof Error ? err.message : "Could not attach file.",
        variant: "error",
      });
    } finally {
      setUploading(false);
    }
  };

  const handleSubmit = async () => {
    const body = text.trim();
    if (!body && attachments.length === 0) return;

    const currentAttachments = attachments;
    setText("");
    setAttachments([]);
    setEmojiOpen(false);
    onTyping(false);
    if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);

    await onSend({
      body,
      attachments: currentAttachments,
      reply_to_message_no: replyTo?.message_no ?? null,
    });
    onCancelReply();
    textareaRef.current?.focus();
  };

  const insertMention = (u: ChatUser) => {
    const handle = u.email.split("@")[0];
    setText((prev) => prev.replace(/(^|\s)@[a-zA-Z0-9._-]*$/, `$1@${handle} `));
    textareaRef.current?.focus();
  };

  const canSend = !disabled && !uploading && (text.trim().length > 0 || attachments.length > 0);

  return (
    <div
      onDragOver={(e) => {
        e.preventDefault();
        setDragging(true);
      }}
      onDragLeave={() => setDragging(false)}
      onDrop={(e) => {
        e.preventDefault();
        setDragging(false);
        if (e.dataTransfer.files?.length) {
          void handleFiles(e.dataTransfer.files);
        }
      }}
      className={`relative border-t border-slate-200/80 dark:border-emerald-300/[0.10] bg-white/95 dark:bg-[#061612]/95 backdrop-blur-xl ${
        compact ? "px-3 py-2.5" : "px-4 py-3"
      }`}
    >
      {/* Drag & Drop Overlay */}
      {dragging && (
        <div className="absolute inset-1.5 z-30 rounded-2xl border-2 border-dashed border-indigo-500 dark:border-emerald-400 bg-indigo-50/95 dark:bg-[#07241c]/95 flex items-center justify-center gap-2 text-xs font-semibold text-indigo-700 dark:text-emerald-200">
          <Upload className="h-4 w-4" />
          Drop files here to attach
        </div>
      )}

      {/* @Mention Autocomplete */}
      {matchedUsers.length > 0 && (
        <div className="absolute bottom-full left-4 right-4 mb-2 rounded-2xl glass-elevated overflow-hidden z-30">
          <div className="p-1.5 space-y-0.5">
            {matchedUsers.map((u) => (
              <button
                key={u.user_no}
                type="button"
                onClick={() => insertMention(u)}
                className="w-full flex items-center justify-between gap-2 rounded-xl px-3 py-2 text-left hover:bg-indigo-50 dark:hover:bg-emerald-500/15 transition"
              >
                <span className="text-xs font-semibold text-slate-800 dark:text-emerald-50">
                  {u.full_name}
                </span>
                <span className="text-[11px] text-slate-400 dark:text-emerald-200/55">
                  @{u.email.split("@")[0]}
                </span>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Reply Preview Banner */}
      {replyTo && (
        <div className="mb-2 flex items-center justify-between gap-2 rounded-xl bg-slate-100/90 dark:bg-emerald-300/[0.07] border-l-2 border-indigo-500 dark:border-emerald-400 px-3 py-1.5">
          <div className="flex items-center gap-2 min-w-0">
            <CornerUpLeft className="h-3.5 w-3.5 text-indigo-500 dark:text-emerald-300 shrink-0" />
            <div className="min-w-0 text-xs">
              <span className="font-semibold text-slate-800 dark:text-emerald-100">
                Replying to {replyTo.sender.full_name}
              </span>
              <p className="text-[11px] text-slate-500 dark:text-emerald-200/65 truncate">
                {replyTo.body || "Attachment"}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onCancelReply}
            className="h-6 w-6 rounded-full text-slate-400 hover:text-slate-700 dark:hover:text-emerald-100 flex items-center justify-center shrink-0"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* Pending Attachments */}
      {attachments.length > 0 && (
        <div className="mb-2 flex flex-wrap gap-1.5">
          {attachments.map((att) => (
            <div
              key={att.id}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-emerald-300/20 bg-slate-50 dark:bg-emerald-300/[0.08] px-2.5 py-1 text-[11px] text-slate-700 dark:text-emerald-100"
            >
              <FileText className="h-3 w-3 text-indigo-500 dark:text-emerald-300" />
              <span className="max-w-[150px] truncate font-medium">{att.name}</span>
              <button
                type="button"
                onClick={() => setAttachments((prev) => prev.filter((a) => a.id !== att.id))}
                className="text-slate-400 hover:text-rose-500"
              >
                <X className="h-3 w-3" />
              </button>
            </div>
          ))}
        </div>
      )}

      {/* Modern Rounded Input Bar */}
      <div className="flex items-end gap-1.5 rounded-2xl border border-slate-200/90 dark:border-emerald-300/[0.15] bg-slate-50/85 dark:bg-[#04110d] px-2 py-1.5 focus-within:bg-white dark:focus-within:bg-[#061813] focus-within:border-indigo-400 dark:focus-within:border-emerald-400/50 focus-within:ring-2 focus-within:ring-indigo-500/15 dark:focus-within:ring-emerald-400/15 transition">
        <input
          ref={fileInputRef}
          type="file"
          multiple
          className="hidden"
          onChange={(e) => {
            if (e.target.files?.length) {
              void handleFiles(e.target.files);
              e.target.value = "";
            }
          }}
        />
        <button
          type="button"
          disabled={uploading}
          onClick={() => fileInputRef.current?.click()}
          title="Attach file or image"
          aria-label="Attach file"
          className="h-8 w-8 rounded-xl text-slate-500 dark:text-emerald-200/65 hover:text-indigo-600 dark:hover:text-emerald-300 hover:bg-slate-200/70 dark:hover:bg-emerald-300/10 flex items-center justify-center shrink-0 transition"
        >
          {uploading ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <Paperclip className="h-4 w-4" />
          )}
        </button>

        <textarea
          ref={textareaRef}
          value={text}
          disabled={disabled}
          rows={1}
          onChange={(e) => {
            setText(e.target.value);
            triggerTyping(e.target.value.trim().length > 0);
          }}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey) {
              e.preventDefault();
              void handleSubmit();
            }
          }}
          placeholder={`Message ${roomName}...`}
          className="flex-1 resize-none bg-transparent py-1.5 text-[13.5px] leading-5 text-slate-900 dark:text-emerald-50 placeholder:text-slate-400 dark:placeholder:text-emerald-200/45 focus:outline-none"
        />

        {/* Emoji Trigger */}
        <div ref={emojiRef} className="relative shrink-0">
          <button
            type="button"
            onClick={() => setEmojiOpen((p) => !p)}
            title="Emoji"
            aria-label="Insert emoji"
            className="h-8 w-8 rounded-xl text-slate-500 dark:text-emerald-200/65 hover:text-indigo-600 dark:hover:text-emerald-300 hover:bg-slate-200/70 dark:hover:bg-emerald-300/10 flex items-center justify-center transition"
          >
            <Smile className="h-4 w-4" />
          </button>

          {emojiOpen && (
            <div className="absolute bottom-full right-0 mb-2 w-56 rounded-2xl glass-elevated p-2 z-30 shadow-xl">
              <div className="grid grid-cols-6 gap-1">
                {EMOJI_PALETTE.map((emoji) => (
                  <button
                    key={emoji}
                    type="button"
                    onClick={() => {
                      setText((prev) => `${prev}${emoji}`);
                      setEmojiOpen(false);
                      textareaRef.current?.focus();
                    }}
                    className="h-8 w-8 rounded-lg hover:bg-slate-100 dark:hover:bg-emerald-400/15 flex items-center justify-center text-base transition"
                  >
                    {emoji}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Crisp Circular Send Button */}
        <button
          type="button"
          disabled={!canSend}
          onClick={() => void handleSubmit()}
          title="Send message"
          aria-label="Send message"
          className={`h-8 w-8 rounded-xl flex items-center justify-center shrink-0 transition-all ${
            canSend
              ? "bg-indigo-600 dark:bg-emerald-500 text-white shadow-sm hover:opacity-95"
              : "bg-slate-200/80 dark:bg-emerald-300/10 text-slate-400 dark:text-emerald-200/35"
          }`}
        >
          <ArrowUp className="h-4 w-4 stroke-[2.5]" />
        </button>
      </div>
    </div>
  );
}
