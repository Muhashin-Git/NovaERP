import React from "react";
import { Laptop, Monitor, Smartphone } from "lucide-react";

export function DeviceIcon({ os, className = "h-4 w-4" }: { os?: string; className?: string }) {
  const lower = (os || "").toLowerCase();
  if (lower.includes("android") || lower.includes("ios")) {
    return <Smartphone className={className} />;
  }
  if (lower.includes("windows") || lower.includes("linux")) {
    return <Monitor className={className} />;
  }
  return <Laptop className={className} />;
}
