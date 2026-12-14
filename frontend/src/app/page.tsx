"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { Sparkles } from "lucide-react";
import { getStoredToken } from "@/lib/api";

export default function HomePage() {
  const router = useRouter();

  useEffect(() => {
    const token = getStoredToken();
    router.replace(token ? "/dashboard" : "/login");
  }, [router]);

  return (
    <div className="min-h-screen flex items-center justify-center bg-[#f4f7fc] dark:bg-[#040d0a] workspace-ambient">
      <div className="flex flex-col items-center gap-4">
        <div className="relative">
          <div className="absolute -inset-2 rounded-2xl bg-indigo-500/25 dark:bg-emerald-500/30 blur-xl animate-pulse" />
          <div className="relative h-12 w-12 rounded-2xl bg-gradient-to-br from-indigo-600 via-indigo-500 to-sky-500 dark:from-[#006A4E] dark:via-emerald-600 dark:to-teal-500 flex items-center justify-center shadow-luminous dark:shadow-luminous-emerald ring-1 ring-white/25">
            <Sparkles className="h-6 w-6 text-white" />
          </div>
        </div>
        <div className="text-center">
          <div className="text-sm font-bold tracking-tight text-slate-900 dark:text-white">
            NovaERP · Commerce OS
          </div>
          <div className="mt-1 flex items-center justify-center gap-2 text-xs font-medium text-slate-500 dark:text-emerald-200/70">
            <div className="h-3.5 w-3.5 rounded-full border-2 border-indigo-600 dark:border-emerald-400 border-t-transparent animate-spin" />
            Initializing workspace...
          </div>
        </div>
      </div>
    </div>
  );
}
