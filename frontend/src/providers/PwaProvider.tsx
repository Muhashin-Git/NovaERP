"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";
import {
  isIosSafari,
  isStandaloneDisplayMode,
  registerNovaServiceWorker,
} from "@/lib/pwa";

interface BeforeInstallPromptEvent extends Event {
  readonly platforms: string[];
  readonly userChoice: Promise<{ outcome: "accepted" | "dismissed"; platform: string }>;
  prompt(): Promise<void>;
}

export type PwaInstallOutcome = "accepted" | "dismissed" | "ios-guide" | "unavailable";

interface PwaContextValue {
  isOnline: boolean;
  isInstalled: boolean;
  canInstall: boolean;
  hasNativePrompt: boolean;
  isIosInstallable: boolean;
  updateAvailable: boolean;
  swActive: boolean;
  iosGuideOpen: boolean;
  setIosGuideOpen: (open: boolean) => void;
  promptInstall: () => Promise<PwaInstallOutcome>;
  applyUpdate: () => void;
  checkForUpdate: () => Promise<boolean>;
}

const PwaContext = createContext<PwaContextValue>({
  isOnline: true,
  isInstalled: false,
  canInstall: false,
  hasNativePrompt: false,
  isIosInstallable: false,
  updateAvailable: false,
  swActive: false,
  iosGuideOpen: false,
  setIosGuideOpen: () => {},
  promptInstall: async () => "unavailable",
  applyUpdate: () => {},
  checkForUpdate: async () => false,
});

export function PwaProvider({ children }: { children: React.ReactNode }) {
  const [isOnline, setIsOnline] = useState(true);
  const [isInstalled, setIsInstalled] = useState(false);
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [isIosInstallable, setIsIosInstallable] = useState(false);
  const [updateAvailable, setUpdateAvailable] = useState(false);
  const [swActive, setSwActive] = useState(false);
  const [iosGuideOpen, setIosGuideOpen] = useState(false);

  const registrationRef = useRef<ServiceWorkerRegistration | null>(null);
  const reloadingRef = useRef(false);

  useEffect(() => {
    setIsOnline(navigator.onLine);
    const installed = isStandaloneDisplayMode();
    setIsInstalled(installed);
    setIsIosInstallable(!installed && isIosSafari());

    const onOnline = () => setIsOnline(true);
    const onOffline = () => setIsOnline(false);

    const onBeforeInstallPrompt = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };

    const onAppInstalled = () => {
      setIsInstalled(true);
      setDeferredPrompt(null);
      setIsIosInstallable(false);
      setIosGuideOpen(false);
    };

    const standaloneQuery = window.matchMedia("(display-mode: standalone)");
    const onDisplayModeChange = (e: MediaQueryListEvent) => {
      if (e.matches) {
        setIsInstalled(true);
        setDeferredPrompt(null);
        setIsIosInstallable(false);
      }
    };

    window.addEventListener("online", onOnline);
    window.addEventListener("offline", onOffline);
    window.addEventListener("beforeinstallprompt", onBeforeInstallPrompt);
    window.addEventListener("appinstalled", onAppInstalled);
    standaloneQuery.addEventListener("change", onDisplayModeChange);

    const onControllerChange = () => {
      if (reloadingRef.current) return;
      reloadingRef.current = true;
      window.location.reload();
    };

    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.addEventListener("controllerchange", onControllerChange);
    }

    const cleanupSw = registerNovaServiceWorker({
      onRegistered: (reg) => {
        registrationRef.current = reg;
        setSwActive(true);
      },
      onUpdateAvailable: (reg) => {
        registrationRef.current = reg;
        setUpdateAvailable(true);
      },
    });

    return () => {
      cleanupSw();
      window.removeEventListener("online", onOnline);
      window.removeEventListener("offline", onOffline);
      window.removeEventListener("beforeinstallprompt", onBeforeInstallPrompt);
      window.removeEventListener("appinstalled", onAppInstalled);
      standaloneQuery.removeEventListener("change", onDisplayModeChange);
      if ("serviceWorker" in navigator) {
        navigator.serviceWorker.removeEventListener("controllerchange", onControllerChange);
      }
    };
  }, []);

  const promptInstall = useCallback(async (): Promise<PwaInstallOutcome> => {
    if (isInstalled) return "unavailable";

    if (deferredPrompt) {
      try {
        await deferredPrompt.prompt();
        const choice = await deferredPrompt.userChoice;
        setDeferredPrompt(null);
        if (choice.outcome === "accepted") {
          setIsInstalled(true);
          return "accepted";
        }
        return "dismissed";
      } catch {
        setDeferredPrompt(null);
        return "unavailable";
      }
    }

    if (isIosInstallable) {
      setIosGuideOpen(true);
      return "ios-guide";
    }

    return "unavailable";
  }, [deferredPrompt, isInstalled, isIosInstallable]);

  const applyUpdate = useCallback(() => {
    const waiting = registrationRef.current?.waiting;
    if (waiting) {
      waiting.postMessage({ type: "SKIP_WAITING" });
      return;
    }
    window.location.reload();
  }, []);

  const checkForUpdate = useCallback(async (): Promise<boolean> => {
    const reg = registrationRef.current;
    if (!reg) return false;
    try {
      await reg.update();
      if (reg.waiting) {
        setUpdateAvailable(true);
        return true;
      }
    } catch {
      // Non-fatal
    }
    return false;
  }, []);

  const hasNativePrompt = deferredPrompt !== null;
  const canInstall = !isInstalled && (hasNativePrompt || isIosInstallable);

  return (
    <PwaContext.Provider
      value={{
        isOnline,
        isInstalled,
        canInstall,
        hasNativePrompt,
        isIosInstallable,
        updateAvailable,
        swActive,
        iosGuideOpen,
        setIosGuideOpen,
        promptInstall,
        applyUpdate,
        checkForUpdate,
      }}
    >
      {children}
    </PwaContext.Provider>
  );
}

export function usePwa() {
  return useContext(PwaContext);
}
