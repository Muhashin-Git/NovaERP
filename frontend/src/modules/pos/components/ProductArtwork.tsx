"use client";

import React from "react";
import {
  Backpack,
  Box,
  Cable,
  Camera,
  Coffee,
  CupSoda,
  Glasses,
  Headphones,
  Keyboard,
  Laptop,
  Smartphone,
  Speaker,
  Tablet,
  Watch,
} from "lucide-react";
import type { PosProduct } from "../types";

const ICON_MAP = {
  headphones: Headphones,
  laptop: Laptop,
  watch: Watch,
  smartphone: Smartphone,
  coffee: Coffee,
  backpack: Backpack,
  keyboard: Keyboard,
  speaker: Speaker,
  bottle: CupSoda,
  glasses: Glasses,
  cable: Cable,
  camera: Camera,
  tablet: Tablet,
  box: Box,
} as const;

export function ProductArtwork({
  product,
  size = "md",
}: {
  product: Pick<PosProduct, "iconKey" | "accentFrom" | "accentTo">;
  size?: "sm" | "md" | "lg";
}) {
  const Icon = ICON_MAP[product.iconKey] ?? Box;

  const sizeClasses =
    size === "sm"
      ? "h-9 w-9 rounded-xl"
      : size === "lg"
      ? "h-14 w-14 rounded-2xl"
      : "h-11 w-11 rounded-xl";

  const iconClasses =
    size === "sm" ? "h-4 w-4" : size === "lg" ? "h-7 w-7" : "h-5 w-5";

  return (
    <div
      className={`relative shrink-0 ${sizeClasses} bg-gradient-to-br ${product.accentFrom} ${product.accentTo} text-white flex items-center justify-center shadow-sm ring-1 ring-inset ring-white/25 overflow-hidden`}
    >
      <div className="pointer-events-none absolute -top-3 -right-3 h-8 w-8 rounded-full bg-white/20 blur-md" />
      <Icon className={`relative z-10 ${iconClasses}`} />
    </div>
  );
}
