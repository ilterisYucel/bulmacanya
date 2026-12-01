/**
 * Ayarlar modeli (ANA-EKRAN-SPEC UC-3).
 * Dil/tema/ses tek yerde, localStorage `bc.settings`; bozuk veri varsayılana düşer.
 * Diller: TR/EN/RU seçilebilir; kelime oyunları seçili dilin sözlüğünü/alfabesini
 * kullanır. UI metinleri hâlâ TR (tam çeviri A1).
 */
import { useSyncExternalStore } from "react";
import { setI18nLanguage } from "../../../shared/lib/i18n";

export type Lang = "tr" | "en" | "ru";
export type SettingsTheme = "system" | "light" | "dark";

export interface SettingsState {
  lang: Lang;
  theme: SettingsTheme;
  sound: boolean;
}

export const DEFAULT_SETTINGS: SettingsState = {
  lang: "tr",
  theme: "system",
  sound: true,
};

const STORAGE_KEY = "bc.settings";
const LANGS: readonly Lang[] = ["tr", "en", "ru"];
const THEMES: readonly SettingsTheme[] = ["system", "light", "dark"];

function langOr(value: unknown): Lang {
  return LANGS.includes(value as Lang) ? (value as Lang) : DEFAULT_SETTINGS.lang;
}

function themeOr(value: unknown): SettingsTheme {
  return THEMES.includes(value as SettingsTheme)
    ? (value as SettingsTheme)
    : DEFAULT_SETTINGS.theme;
}

/** Ham JSON'u doğrular; geçersiz alan varsayılana düşer (FR-3.1). */
export function parseSettings(raw: string | null): SettingsState {
  if (!raw) return DEFAULT_SETTINGS;
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    return DEFAULT_SETTINGS;
  }
  if (!data || typeof data !== "object") return DEFAULT_SETTINGS;
  const input = data as Record<string, unknown>;
  return {
    lang: langOr(input.lang),
    theme: themeOr(input.theme),
    sound:
      typeof input.sound === "boolean" ? input.sound : DEFAULT_SETTINGS.sound,
  };
}

export function loadSettings(): SettingsState {
  try {
    return parseSettings(globalThis.localStorage?.getItem(STORAGE_KEY) ?? null);
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export function saveSettings(settings: SettingsState): void {
  try {
    globalThis.localStorage?.setItem(STORAGE_KEY, JSON.stringify(settings));
  } catch {
    // Depolama kapalı/erişilemez — ayarlar bu oturumda bellekte kalır.
  }
}

let state: SettingsState | undefined;
const listeners = new Set<() => void>();

function getSnapshot(): SettingsState {
  state ??= loadSettings();
  return state;
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** Kısmi güncelleme: kaydeder ve aboneleri bilgilendirir. */
export function updateSettings(patch: Partial<SettingsState>): void {
  state = { ...getSnapshot(), ...patch };
  saveSettings(state);
  setI18nLanguage(state.lang);
  for (const listener of listeners) listener();
}

// İlk yüklemede aktif UI dilini ayarla (uygulama açılışında).
setI18nLanguage(loadSettings().lang);

export function useSettings(): SettingsState {
  return useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
}
