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
    <div className="min-h-screen flex items-center justify-center bg-[#f4f6fb] dark:bg-[#031410] workspace-ambient">
      <div className="flex flex-col items-center gap-4">
        <div className="relative">
          <div className="absolute -inset-2 rounded-2xl bg-indigo-500/25 dark:bg-emerald-500/30 blur-xl animate-pulse" />
          <div className="relative h-12 w-12 rounded-2xl bg-gradient-to-br from-indigo-600 via-indigo-500 to-sky-500 dark:from-[#006A4E] dark:via-emerald-600 dark:to-teal-500 flex items-center justify-center shadow-luminous dark:shadow-luminous-emerald">
            <Sparkles className="h-6 w-6 text-white" />
          </div>
        </div>
        <div className="flex items-center gap-2.5 text-sm font-medium text-slate-600 dark:text-emerald-100/85">
          <div className="h-4 w-4 rounded-full border-2 border-indigo-600 dark:border-emerald-400 border-t-transparent animate-spin" />
          Initializing NovaERP...
        </div>
      </div>
    </div>
  );
}
