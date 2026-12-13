import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import { isThemeName, THEME_STORAGE_KEY, THEMES, type ThemeName } from "../utils/themes";
import { PaletteContext, type PaletteContextValue } from "./palette-context";

function getInitialTheme(): ThemeName {
  if (typeof window === "undefined") return "default";
  try {
    const stored = window.localStorage.getItem(THEME_STORAGE_KEY);
    if (stored && isThemeName(stored)) return stored;
  } catch {
  }
  return "default";
}

function ensureThemesStylesheetLoaded(theme: ThemeName) {
  if (theme !== "default") {
    void import("@/styles/themes.css").catch(() => {});
  }
}

function applyThemeAttribute(theme: ThemeName) {
  if (typeof document === "undefined") return;
  ensureThemesStylesheetLoaded(theme);
  const el = document.documentElement;
  if (theme === "default") {
    el.removeAttribute("data-theme");
  } else {
    el.setAttribute("data-theme", theme);
  }
}

export function PaletteProvider({ children }: { children: ReactNode }) {
  const [theme, setThemeState] = useState<ThemeName>(() => getInitialTheme());
  const [isHydrated] = useState(() => typeof window !== "undefined");

  useEffect(() => {
    applyThemeAttribute(theme);
  }, [theme]);

  useEffect(() => {
    const handleStorage = (e: StorageEvent) => {
      if (e.key === THEME_STORAGE_KEY) {
        if (e.newValue && isThemeName(e.newValue)) {
          setThemeState(e.newValue);
          applyThemeAttribute(e.newValue);
        } else if (e.newValue === null) {
          setThemeState("default");
          applyThemeAttribute("default");
        }
      }
    };
    window.addEventListener("storage", handleStorage);
    return () => window.removeEventListener("storage", handleStorage);
  }, []);

  const setTheme = useCallback((next: ThemeName) => {
    if (!isThemeName(next)) return;
    setThemeState(next);
    try {
      if (next === "default") {
        window.localStorage.removeItem(THEME_STORAGE_KEY);
      } else {
        window.localStorage.setItem(THEME_STORAGE_KEY, next);
      }
    } catch {
    }
    applyThemeAttribute(next);
  }, []);

  const value = useMemo<PaletteContextValue>(
    () => ({
      theme,
      setTheme,
      themes: THEMES,
      isHydrated,
    }),
    [theme, setTheme, isHydrated],
  );

  return <PaletteContext.Provider value={value}>{children}</PaletteContext.Provider>;
}
