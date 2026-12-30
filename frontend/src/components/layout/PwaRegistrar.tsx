"use client";

import { useEffect } from "react";
import { registerNovaServiceWorker } from "@/lib/pwa";

export function PwaRegistrar() {
  useEffect(() => {
    registerNovaServiceWorker();
  }, []);
  return null;
}
