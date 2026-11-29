/**
 * Tema modu çözümü (UI-TOKENS-SPEC UC-5).
 * "system" → işletim sistemi tercihi; "light"/"dark" → açık override.
 */
export type ThemeMode = "system" | "light" | "dark";
export type ResolvedTheme = "light" | "dark";

export function resolveTheme(mode: ThemeMode, systemDark: boolean): ResolvedTheme {
  if (mode === "system") return systemDark ? "dark" : "light";
  return mode;
}
