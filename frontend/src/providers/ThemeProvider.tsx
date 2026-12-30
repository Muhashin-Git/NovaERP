"use client";

import React, { createContext, useCallback, useContext, useEffect, useState } from "react";

export type ThemePreference = "light" | "dark" | "system";
export type ResolvedTheme = "light" | "dark";
export type UiDensity = "comfortable" | "compact";

interface ThemeContextValue {
  theme: ResolvedTheme;
  preference: ThemePreference;
  density: UiDensity;
  toggleTheme: () => void;
  setTheme: (theme: ThemePreference) => void;
  setDensity: (density: UiDensity) => void;
}

const ThemeContext = createContext<ThemeContextValue>({
  theme: "light",
  preference: "system",
  density: "comfortable",
  toggleTheme: () => {},
  setTheme: () => {},
  setDensity: () => {},
});

const STORAGE_KEY = "novaerp_theme_mode";
const DENSITY_KEY = "novaerp_ui_density";

function resolveSystemTheme(): ResolvedTheme {
  if (typeof window === "undefined") return "light";
  return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
}

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [preference, setPreferenceState] = useState<ThemePreference>("system");
  const [resolved, setResolved] = useState<ResolvedTheme>("light");
  const [density, setDensityState] = useState<UiDensity>("comfortable");

  const applyResolved = useCallback((nextResolved: ResolvedTheme) => {
    setResolved(nextResolved);
    document.documentElement.classList.toggle("dark", nextResolved === "dark");

    // Keep PWA title bar / mobile status bar theme-color synchronized with active theme
    const color = nextResolved === "dark" ? "#061612" : "#f4f7fc";
    let meta = document.querySelector<HTMLMetaElement>(
      'meta[name="theme-color"][data-nova-theme="dynamic"]'
    );
    if (!meta) {
      meta = document.createElement("meta");
      meta.name = "theme-color";
      meta.setAttribute("data-nova-theme", "dynamic");
      document.head.appendChild(meta);
    }
    meta.content = color;
  }, []);

  useEffect(() => {
    const saved = localStorage.getItem(STORAGE_KEY) as ThemePreference | null;
    const savedDensity = localStorage.getItem(DENSITY_KEY) as UiDensity | null;

    if (saved === "light" || saved === "dark" || saved === "system") {
      setPreferenceState(saved);
      applyResolved(saved === "system" ? resolveSystemTheme() : saved);
    } else {
      setPreferenceState("system");
      applyResolved(resolveSystemTheme());
    }

    if (savedDensity === "compact" || savedDensity === "comfortable") {
      setDensityState(savedDensity);
      document.documentElement.setAttribute("data-density", savedDensity);
    }
  }, [applyResolved]);

  useEffect(() => {
    if (preference !== "system") return;
    const media = window.matchMedia("(prefers-color-scheme: dark)");
    const onChange = (e: MediaQueryListEvent) => applyResolved(e.matches ? "dark" : "light");
    media.addEventListener("change", onChange);
    return () => media.removeEventListener("change", onChange);
  }, [preference, applyResolved]);

  const setTheme = useCallback(
    (next: ThemePreference) => {
      setPreferenceState(next);
      localStorage.setItem(STORAGE_KEY, next);
      applyResolved(next === "system" ? resolveSystemTheme() : next);
    },
    [applyResolved]
  );

  const toggleTheme = useCallback(() => {
    setTheme(resolved === "dark" ? "light" : "dark");
  }, [resolved, setTheme]);

  const setDensity = useCallback((next: UiDensity) => {
    setDensityState(next);
    localStorage.setItem(DENSITY_KEY, next);
    document.documentElement.setAttribute("data-density", next);
  }, []);

  return (
    <ThemeContext.Provider
      value={{
        theme: resolved,
        preference,
        density,
        toggleTheme,
        setTheme,
        setDensity,
      }}
    >
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  return useContext(ThemeContext);
}
