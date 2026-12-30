"use client";

import React, { useMemo, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Hash, Lock, MessageSquare, Search, UserPlus, X } from "lucide-react";
import { APPLE_BACKDROP_VARIANTS, APPLE_SPOTLIGHT_VARIANTS } from "@/config/motion";
import { ModalPortal } from "@/components/ui/ModalPortal";
import { ChatAvatar } from "./PresenceDot";
import type { ChatUser } from "../types";

interface NewConversationModalProps {
  open: boolean;
  initialMode?: "direct" | "channel";
  users: ChatUser[];
  currentUserNo: number;
  onClose: () => void;
  onStartDirect: (targetUserNo: number) => Promise<void>;
  onCreateChannel: (payload: {
    name: string;
    description?: string;
    room_type: "channel";
    is_private: boolean;
    member_user_nos: number[];
  }) => Promise<void>;
}

export default function NewConversationModal({
  open,
  initialMode = "direct",
  users,
  currentUserNo,
  onClose,
  onStartDirect,
  onCreateChannel,
}: NewConversationModalProps) {
  const [mode, setMode] = useState<"direct" | "channel">(initialMode);
  const [userSearch, setUserSearch] = useState("");
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [isPrivate, setIsPrivate] = useState(false);
  const [selectedMembers, setSelectedMembers] = useState<number[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  const filteredUsers = useMemo(() => {
    const q = userSearch.trim().toLowerCase();
    const list = q
      ? users.filter(
          (u) =>
            u.full_name.toLowerCase().includes(q) ||
            u.email.toLowerCase().includes(q)
        )
      : users;
    return [...list].sort((a, b) => (b.role === "bot" ? 1 : 0) - (a.role === "bot" ? 1 : 0));
  }, [userSearch, users]);

  const otherUsers = useMemo(
    () => users.filter((u) => u.user_no !== currentUserNo),
    [currentUserNo, users]
  );

  const toggleMember = (uid: number) => {
    setSelectedMembers((prev) =>
      prev.includes(uid) ? prev.filter((id) => id !== uid) : [...prev, uid]
    );
  };

  const handleSubmitChannel = async (e: React.FormEvent) => {
    e.preventDefault();
    if (name.trim().length < 2) {
      setError("Please enter a channel name (at least 2 characters).");
      return;
    }
    setSubmitting(true);
    setError("");
    try {
      await onCreateChannel({
        name: name.trim(),
        description: description.trim() || undefined,
        room_type: "channel",
        is_private: isPrivate,
        member_user_nos: selectedMembers,
      });
      setName("");
      setDescription("");
      setIsPrivate(false);
      setSelectedMembers([]);
      onClose();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Could not create channel.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <ModalPortal>
      <AnimatePresence>
        {open && (
          <motion.div
            variants={APPLE_BACKDROP_VARIANTS}
            initial="hidden"
            animate="visible"
            exit="exit"
            onClick={onClose}
            className="fixed inset-0 z-[75] bg-slate-950/45 dark:bg-[#010906]/70 backdrop-blur-md flex items-center justify-center p-4"
          >
            <motion.div
              variants={APPLE_SPOTLIGHT_VARIANTS}
              initial="hidden"
              animate="visible"
              exit="exit"
              onClick={(e) => e.stopPropagation()}
              className="relative w-full max-w-md rounded-2xl glass-elevated overflow-hidden"
            >
              <div className="top-sheen" />

              <div className="px-5 py-4 border-b border-slate-200/75 dark:border-emerald-300/10 flex items-center justify-between">
                <h3 className="text-sm font-bold text-slate-900 dark:text-emerald-50">
                  New Conversation
                </h3>
                <button
                  type="button"
                  onClick={onClose}
                  className="h-8 w-8 rounded-full text-slate-400 hover:text-slate-700 dark:hover:text-emerald-100 hover:bg-slate-100 dark:hover:bg-emerald-300/10 flex items-center justify-center"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="px-5 pt-4">
                <div className="grid grid-cols-2 gap-1 rounded-xl bg-slate-100 dark:bg-emerald-300/[0.07] p-1">
                  <button
                    type="button"
                    onClick={() => {
                      setMode("direct");
                      setError("");
                    }}
                    className={`flex items-center justify-center gap-1.5 rounded-lg py-1.5 text-xs font-semibold transition ${
                      mode === "direct"
                        ? "bg-white dark:bg-[#0e3026] text-slate-900 dark:text-emerald-50 shadow-xs"
                        : "text-slate-500 dark:text-emerald-200/65 hover:text-slate-800 dark:hover:text-emerald-100"
                    }`}
                  >
                    <MessageSquare className="h-3.5 w-3.5" />
                    Direct Message
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setMode("channel");
                      setError("");
                    }}
                    className={`flex items-center justify-center gap-1.5 rounded-lg py-1.5 text-xs font-semibold transition ${
                      mode === "channel"
                        ? "bg-white dark:bg-[#0e3026] text-slate-900 dark:text-emerald-50 shadow-xs"
                        : "text-slate-500 dark:text-emerald-200/65 hover:text-slate-800 dark:hover:text-emerald-100"
                    }`}
                  >
                    <Hash className="h-3.5 w-3.5" />
                    New Channel
                  </button>
                </div>
              </div>

              {mode === "direct" ? (
                <div className="p-5 space-y-3">
                  <div className="relative">
                    <Search className="h-3.5 w-3.5 text-slate-400 dark:text-emerald-200/50 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      autoFocus
                      value={userSearch}
                      onChange={(e) => setUserSearch(e.target.value)}
                      placeholder="Search teammates by name or email..."
                      className="w-full h-9 rounded-xl border border-slate-200/90 dark:border-emerald-300/15 bg-white dark:bg-[#051410] pl-9 pr-3 text-xs text-slate-900 dark:text-emerald-50 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 dark:focus:ring-emerald-400/25"
                    />
                  </div>

                  <div className="max-h-64 overflow-y-auto space-y-1">
                    {filteredUsers.length === 0 ? (
                      <div className="py-8 text-center text-xs text-slate-400 dark:text-emerald-200/55">
                        No matching teammates found.
                      </div>
                    ) : (
                      filteredUsers.map((u) => (
                        <button
                          key={u.user_no}
                          type="button"
                          onClick={async () => {
                            await onStartDirect(u.user_no);
                            onClose();
                          }}
                          className="w-full flex items-center justify-between gap-3 rounded-xl px-3 py-2 text-left hover:bg-indigo-50/80 dark:hover:bg-emerald-500/15 transition"
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <ChatAvatar
                              name={u.full_name}
                              avatarUrl={u.avatar_url}
                              presence={u.presence}
                              isBot={u.role === "bot"}
                              size="sm"
                            />
                            <div className="min-w-0">
                              <div className="text-xs font-semibold text-slate-900 dark:text-emerald-50 truncate">
                                {u.full_name}
                                {u.role === "bot" && (
                                  <span className="ml-1.5 rounded-full bg-indigo-100 dark:bg-emerald-500/20 px-1.5 py-0.2 text-[9px] font-bold uppercase text-indigo-700 dark:text-emerald-200">
                                    ERP Bot
                                  </span>
                                )}
                                {u.user_no === currentUserNo && (
                                  <span className="ml-1.5 text-[10px] font-medium text-indigo-600 dark:text-emerald-300">
                                    (Saved Notes)
                                  </span>
                                )}
                              </div>
                              <div className="text-[11px] text-slate-400 dark:text-emerald-200/55 truncate">
                                {u.email}
                              </div>
                            </div>
                          </div>
                          <span className="text-[10.5px] capitalize text-slate-400 dark:text-emerald-200/55 shrink-0">
                            {u.presence}
                          </span>
                        </button>
                      ))
                    )}
                  </div>
                </div>
              ) : (
                <form onSubmit={handleSubmitChannel} className="p-5 space-y-4">
                  {error && (
                    <div className="rounded-xl bg-rose-50 dark:bg-rose-500/15 border border-rose-200 dark:border-rose-400/30 px-3 py-2 text-xs text-rose-700 dark:text-rose-200">
                      {error}
                    </div>
                  )}

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-emerald-100 mb-1.5">
                      Channel Name
                    </label>
                    <input
                      autoFocus
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="e.g. Warehouse Team"
                      className="w-full h-9 rounded-xl border border-slate-200/90 dark:border-emerald-300/15 bg-white dark:bg-[#051410] px-3 text-xs text-slate-900 dark:text-emerald-50 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 dark:focus:ring-emerald-400/25"
                      required
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-emerald-100 mb-1.5">
                      Description <span className="font-normal text-slate-400">(optional)</span>
                    </label>
                    <input
                      value={description}
                      onChange={(e) => setDescription(e.target.value)}
                      placeholder="What is this channel about?"
                      className="w-full h-9 rounded-xl border border-slate-200/90 dark:border-emerald-300/15 bg-white dark:bg-[#051410] px-3 text-xs text-slate-900 dark:text-emerald-50 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 dark:focus:ring-emerald-400/25"
                    />
                  </div>

                  <label className="flex items-center justify-between gap-3 rounded-xl border border-slate-200/80 dark:border-emerald-300/15 bg-slate-50/75 dark:bg-emerald-300/[0.04] px-3.5 py-2.5 cursor-pointer">
                    <div className="flex items-center gap-2.5">
                      <Lock className="h-4 w-4 text-indigo-500 dark:text-emerald-300 shrink-0" />
                      <div>
                        <div className="text-xs font-semibold text-slate-800 dark:text-emerald-50">
                          Private Channel
                        </div>
                        <div className="text-[10.5px] text-slate-500 dark:text-emerald-200/60">
                          Only invited people can view or join
                        </div>
                      </div>
                    </div>
                    <input
                      type="checkbox"
                      checked={isPrivate}
                      onChange={(e) => setIsPrivate(e.target.checked)}
                      className="h-4 w-4 rounded accent-indigo-600 dark:accent-emerald-500"
                    />
                  </label>

                  {isPrivate && otherUsers.length > 0 && (
                    <div>
                      <div className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-600 dark:text-emerald-100/80 mb-1.5">
                        <UserPlus className="h-3.5 w-3.5" />
                        Invite Members ({selectedMembers.length})
                      </div>
                      <div className="max-h-32 overflow-y-auto space-y-1 rounded-xl border border-slate-200/80 dark:border-emerald-300/15 p-1.5">
                        {otherUsers.map((u) => {
                          const checked = selectedMembers.includes(u.user_no);
                          return (
                            <button
                              key={u.user_no}
                              type="button"
                              onClick={() => toggleMember(u.user_no)}
                              className={`w-full flex items-center justify-between gap-2 rounded-lg px-2 py-1.5 text-left text-xs transition ${
                                checked
                                  ? "bg-indigo-50 dark:bg-emerald-500/20 text-indigo-700 dark:text-emerald-100"
                                  : "hover:bg-slate-50 dark:hover:bg-emerald-300/[0.06] text-slate-700 dark:text-emerald-100/80"
                              }`}
                            >
                              <span className="flex items-center gap-2 min-w-0">
                                <ChatAvatar name={u.full_name} presence={u.presence} size="xs" />
                                <span className="truncate font-medium">{u.full_name}</span>
                              </span>
                              <span className="text-[10px] font-semibold">
                                {checked ? "Selected" : "Invite"}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  <div className="flex items-center justify-end gap-2 pt-1">
                    <button
                      type="button"
                      onClick={onClose}
                      className="rounded-xl border border-slate-200 dark:border-emerald-300/15 px-3.5 py-2 text-xs font-semibold text-slate-600 dark:text-emerald-200/75 hover:bg-slate-100 dark:hover:bg-emerald-300/10"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={submitting}
                      className="rounded-xl bg-indigo-600 dark:bg-emerald-600 px-4 py-2 text-xs font-semibold text-white shadow-xs hover:opacity-95 disabled:opacity-50"
                    >
                      {submitting ? "Creating..." : "Create Channel"}
                    </button>
                  </div>
                </form>
              )}
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </ModalPortal>
  );
}
