import React, { Suspense } from "react";
import LiveChatWorkspace from "@/modules/live-chat/LiveChatWorkspace";

export default function LiveChatPage() {
  return (
    <Suspense
      fallback={
        <div className="flex-1 flex items-center justify-center text-xs text-slate-500 dark:text-emerald-200/60">
          Loading NovaERP Live Chat...
        </div>
      }
    >
      <LiveChatWorkspace />
    </Suspense>
  );
}
