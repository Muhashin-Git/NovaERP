"use client";

import React from "react";
import { MotionConfig } from "framer-motion";
import { APPLE_DEFAULT_TRANSITION } from "@/config/motion";

export function MotionProvider({ children }: { children: React.ReactNode }) {
  return (
    <MotionConfig reducedMotion="user" transition={APPLE_DEFAULT_TRANSITION}>
      {children}
    </MotionConfig>
  );
}
