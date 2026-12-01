/**
 * categories — kelime kategorisi görünen adları (dil başına).
 *
 * Kimlikler TR taksonomisidir (tüm dillerde ortak anahtar); görünen ad Bilmece
 * ipucunda seçili dile göre gösterilir.
 */
import type { Language } from "./language";

export const CATEGORY_LABELS: Record<string, Record<Language, string>> = {
  hayvan: { tr: "hayvan", en: "animals", ru: "животные" },
  meyve: { tr: "meyve", en: "fruits", ru: "фрукты" },
  sebze: { tr: "sebze", en: "vegetables", ru: "овощи" },
  yiyecek: { tr: "yiyecek", en: "food", ru: "еда" },
  "içecek": { tr: "içecek", en: "drinks", ru: "напитки" },
  "eşya": { tr: "eşya", en: "objects", ru: "предметы" },
  giysi: { tr: "giysi", en: "clothing", ru: "одежда" },
  "doğa": { tr: "doğa", en: "nature", ru: "природа" },
  bitki: { tr: "bitki", en: "plants", ru: "растения" },
  "çiçek": { tr: "çiçek", en: "flowers", ru: "цветы" },
  meslek: { tr: "meslek", en: "professions", ru: "профессии" },
  "yapı": { tr: "yapı", en: "buildings", ru: "здания" },
  yer: { tr: "yer", en: "places", ru: "места" },
  "taşıt": { tr: "taşıt", en: "vehicles", ru: "транспорт" },
  "müzik": { tr: "müzik", en: "music", ru: "музыка" },
  spor: { tr: "spor", en: "sports", ru: "спорт" },
  beden: { tr: "beden", en: "body", ru: "тело" },
  zaman: { tr: "zaman", en: "time", ru: "время" },
  renk: { tr: "renk", en: "colors", ru: "цвета" },
  "sayı": { tr: "sayı", en: "numbers", ru: "числа" },
  aile: { tr: "aile", en: "family", ru: "семья" },
};
