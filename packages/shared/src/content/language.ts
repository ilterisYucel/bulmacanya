/** language — desteklenen içerik dilleri (oyun sözlükleri + alfabeler). */
export type Language = "tr" | "en" | "ru";

export const LANGUAGES: readonly Language[] = ["tr", "en", "ru"] as const;
