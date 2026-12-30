"use client";

import React from "react";
import { Bot } from "lucide-react";
import { resolveMediaUrl } from "@/lib/api";
import { getInitials } from "@/lib/format";
import type { PresenceStatus } from "../types";

const PRESENCE_STYLES: Record<PresenceStatus, { dot: string; label: string }> = {
  online: { dot: "bg-emerald-500 dark:bg-emerald-400", label: "Online" },
  away: { dot: "bg-amber-400", label: "Away" },
  busy: { dot: "bg-rose-500", label: "Busy" },
  offline: { dot: "bg-slate-300 dark:bg-emerald-200/25", label: "Offline" },
};

export function PresenceDot({
  status = "offline",
  size = "sm",
  pulse = false,
}: {
  status?: PresenceStatus;
  size?: "xs" | "sm" | "md";
  pulse?: boolean;
}) {
  const dims = size === "xs" ? "h-2 w-2" : size === "md" ? "h-3 w-3" : "h-2.5 w-2.5";
  const cfg = PRESENCE_STYLES[status] || PRESENCE_STYLES.offline;
  return (
    <span className={`relative inline-flex ${dims} shrink-0`} title={cfg.label}>
      {pulse && status === "online" && (
        <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-60" />
      )}
      <span
        className={`relative inline-flex rounded-full ${dims} ${cfg.dot} ring-2 ring-white dark:ring-[#081b16]`}
      />
    </span>
  );
}

export function ChatAvatar({
  name,
  avatarUrl,
  presence,
  isBot = false,
  size = "md",
  showPresence = true,
}: {
  name: string;
  avatarUrl?: string | null;
  presence?: PresenceStatus;
  isBot?: boolean;
  size?: "xs" | "sm" | "md" | "lg";
  showPresence?: boolean;
}) {
  const sizeClass =
    size === "xs"
      ? "h-6 w-6 text-[9.5px]"
      : size === "sm"
      ? "h-7 w-7 text-[10.5px]"
      : size === "lg"
      ? "h-10 w-10 text-xs"
      : "h-8 w-8 text-[11px]";

  const iconSize =
    size === "xs" ? "h-3 w-3" : size === "sm" ? "h-3.5 w-3.5" : size === "lg" ? "h-5 w-5" : "h-4 w-4";

  const resolvedAvatar = resolveMediaUrl(avatarUrl);

  return (
    <div className={`relative shrink-0 ${sizeClass}`}>
      <div
        className={`${sizeClass} rounded-full overflow-hidden text-white font-bold flex items-center justify-center shadow-xs ${
          isBot
            ? "bg-gradient-to-br from-violet-600 via-indigo-500 to-sky-500 dark:from-emerald-500 dark:via-teal-500 dark:to-cyan-500"
            : "bg-gradient-to-br from-indigo-600 via-indigo-500 to-sky-500 dark:from-[#006A4E] dark:via-emerald-600 dark:to-teal-500"
        }`}
      >
        {isBot ? (
          <Bot className={iconSize} />
        ) : resolvedAvatar ? (
          <img src={resolvedAvatar} alt={name} className="h-full w-full object-cover" />
        ) : (
          <span>{getInitials(name)}</span>
        )}
      </div>
      {showPresence && presence && (
        <span className="absolute -bottom-0.5 -right-0.5">
          <PresenceDot status={isBot ? "online" : presence} size={size === "xs" ? "xs" : "sm"} />
        </span>
      )}
    </div>
  );
}
