/**
 * DilliDüdük dil yapılandırması (build-time araçların tek kaynağı).
 *
 * Yeni dil eklemek: buraya bir satır ekle → `bun tools/build-dilliduduk-words.mjs`
 * (kelime tablosuna yeni dil sütunu; eksik etiketler raporlanır) ve
 * `bun tools/build-dilliduduk-audio.mjs` (yalnız yeni dilin MP3'leri üretilir).
 *
 * Alanlar:
 * - lang: oyun içi dil kodu (shared `Language` ile aynı olmalı)
 * - wikidata: Wikidata dil kodu (etiket/description dili)
 * - ttsVoice: edge-tts ses adı (build-time MP3 üretimi)
 * - uppercaseLocale: kelime büyük harfe çevrilirken kullanılacak locale (İ/İ, Ё vb.)
 */
export const DILLIDUDUK_LANGUAGES = [
  { lang: "tr", wikidata: "tr", ttsVoice: "tr-TR-EmelNeural", uppercaseLocale: "tr-TR" },
  { lang: "en", wikidata: "en", ttsVoice: "en-US-AriaNeural", uppercaseLocale: "en-US" },
  { lang: "ru", wikidata: "ru", ttsVoice: "ru-RU-SvetlanaNeural", uppercaseLocale: "ru-RU" },
];

/** Aday kelime listesinin kaynağı (bu dilin mevcut word listesi anchor olur). */
export const WORD_SOURCE_LANG = "en";

/** Mevcut dil word listesi dosyaları (shared content). */
export const WORD_LIST_FILES = {
  tr: "packages/shared/src/content/tr-words.ts",
  en: "packages/shared/src/content/en-words.ts",
  ru: "packages/shared/src/content/ru-words.ts",
};

/** Üretilen dosyalar. */
export const WORDS_OUTPUT = "packages/shared/src/content/dilliduduk-words.ts";
export const AUDIO_DIR = "apps/games/src/dilliduduk/assets/audio";
export const AUDIO_MANIFEST = "apps/games/src/dilliduduk/ui/audioManifest.ts";
