"use client";

import React, { useEffect, useState } from "react";
import { resolveMediaUrl } from "@/lib/api";
import { getInitials } from "@/lib/format";

interface UserAvatarProps {
  src?: string | null;
  name?: string | null;
  size?: "xs" | "sm" | "md" | "lg" | "xl";
  shape?: "circle" | "rounded";
  className?: string;
}

const SIZE_CLASSES: Record<NonNullable<UserAvatarProps["size"]>, string> = {
  xs: "h-7 w-7 text-[10px]",
  sm: "h-8 w-8 text-[11px]",
  md: "h-10 w-10 text-xs",
  lg: "h-12 w-12 text-sm",
  xl: "h-16 w-16 text-base",
};

export function UserAvatar({
  src,
  name,
  size = "sm",
  shape = "rounded",
  className = "",
}: UserAvatarProps) {
  const resolved = resolveMediaUrl(src);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [resolved]);

  const radius = shape === "circle" ? "rounded-full" : size === "lg" || size === "xl" ? "rounded-2xl" : "rounded-xl";
  const initials = getInitials(name);

  return (
    <span
      className={`relative overflow-hidden bg-gradient-to-br from-indigo-600 to-sky-500 dark:from-[#006A4E] dark:to-emerald-500 text-white font-bold flex items-center justify-center shrink-0 select-none ${SIZE_CLASSES[size]} ${radius} ${className}`}
    >
      {resolved && !failed ? (
        <img
          src={resolved}
          alt={name || "User avatar"}
          onError={() => setFailed(true)}
          className="h-full w-full object-cover"
        />
      ) : (
        <span className="tracking-tight">{initials}</span>
      )}
    </span>
  );
}
