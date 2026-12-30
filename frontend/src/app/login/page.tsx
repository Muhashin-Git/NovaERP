"use client";

import React, { useEffect, useState } from "react";
import CommerceShowcase from "@/components/auth/CommerceShowcase";
import LoginFormPanel from "@/components/auth/LoginFormPanel";
import type { ShowcasePillarKey } from "@/types";

const PILLAR_ORDER: ShowcasePillarKey[] = ["commerce", "intelligence", "security"];

export default function LoginPage() {
  const [activeModuleId, setActiveModuleId] = useState<ShowcasePillarKey>("commerce");
  const [autoCyclePaused, setAutoCyclePaused] = useState(false);
  const [timezone, setTimezone] = useState("UTC");

  useEffect(() => {
    setTimezone(Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC");
  }, []);

  useEffect(() => {
    if (autoCyclePaused) return;
    const timer = setInterval(() => {
      setActiveModuleId((prev) => PILLAR_ORDER[(PILLAR_ORDER.indexOf(prev) + 1) % PILLAR_ORDER.length]);
    }, 5500);
    return () => clearInterval(timer);
  }, [autoCyclePaused]);

  const handleSelectModule = (id: ShowcasePillarKey) => {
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
