/**
 * ThemeProvider (UI-TOKENS-SPEC FR-5.2): effective temayı <html>'e uygular.
 * Controlled: kalıcılık Settings'tedir (ANA-EKRAN K6), burada yalnız DOM senkronu.
 */
import { useEffect, type ReactNode } from "react";
import { resolveTheme, type ThemeMode } from "./theme";

export function ThemeProvider({ mode, children }: { mode: ThemeMode; children: ReactNode }) {
  useEffect(() => {
    const media = window.matchMedia("(prefers-color-scheme: dark)");
    const apply = () => {
      const theme = resolveTheme(mode, media.matches);
      const root = document.documentElement;
      root.dataset.theme = theme;
      root.classList.toggle("ion-palette-dark", theme === "dark");
    };
    apply();
    if (mode !== "system") return;
    media.addEventListener("change", apply);
    return () => media.removeEventListener("change", apply);
  }, [mode]);

  return <>{children}</>;
}
