"use client";

import React, { useEffect, useState } from "react";
import CommerceShowcase from "@/components/auth/CommerceShowcase";
import LoginFormPanel from "@/components/auth/LoginFormPanel";
import type { CommerceModuleKey } from "@/types";

const MODULE_ORDER: CommerceModuleKey[] = ["inventory", "sales", "payments", "ecommerce"];

export default function LoginPage() {
  const [activeModuleId, setActiveModuleId] = useState<CommerceModuleKey>("inventory");
  const [autoCyclePaused, setAutoCyclePaused] = useState(false);
  const [timezone, setTimezone] = useState("UTC");

  useEffect(() => {
    setTimezone(Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC");
  }, []);

  useEffect(() => {
    if (autoCyclePaused) return;
    const timer = setInterval(() => {
      setActiveModuleId((prev) => MODULE_ORDER[(MODULE_ORDER.indexOf(prev) + 1) % MODULE_ORDER.length]);
    }, 5500);
    return () => clearInterval(timer);
  }, [autoCyclePaused]);

  const handleSelectModule = (id: CommerceModuleKey) => {
    setAutoCyclePaused(true);
    setActiveModuleId(id);
  };

  return (
    <div className="min-h-screen w-full grid lg:grid-cols-12 bg-[#f4f7fc] dark:bg-[#040d0a] text-slate-900 dark:text-slate-100 transition-colors duration-300">
      <CommerceShowcase
        activeModuleId={activeModuleId}
        timezone={timezone}
        onSelectModule={handleSelectModule}
        onPauseCycle={() => setAutoCyclePaused(true)}
      />
      <LoginFormPanel
        activeModuleId={activeModuleId}
        onSelectModule={handleSelectModule}
      />
    </div>
  );
}
