/**
 * build-dilliduduk-words — Wikidata (CC0) → üç dilli DilliDüdük kelime tablosu.
 *
 * Çalıştırma: `bun tools/build-dilliduduk-words.mjs`
 * Çıktı: `packages/shared/src/content/dilliduduk-words.ts` (repo'ya commit edilir;
 * runtime'da internet YOK).
 *
 * Dil-parametreli: `tools/dilliduduk/config.mjs` içindeki tüm diller için etiket
 * (kelime) ve `schema:description` (anlam) çekilir; yeni dil = config satırı +
 * yeniden çalıştırma. Yalnızca **bütün dillerde** etiket + anlamı olan (tek
 * kelimelik) kavramlar tabloya girer; eksikler raporlanır.
 *
 * Belirsiz kavramlarda (aynı kelime birden çok QID): mevcut shared kelime
 * listelerinin kategori eşleşmesi + sitelinks sayısıyla puanlanır; en yüksek
 * puanlı kavram seçilir.
 */
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import {
  DILLIDUDUK_LANGUAGES,
  WORD_LIST_FILES,
  WORD_SOURCE_LANG,
  WORDS_OUTPUT,
} from "./dilliduduk/config.mjs";

const ROOT = process.cwd();
const SPARQL = "https://query.wikidata.org/sparql";
const UA = "bulmacanya-dilliduduk-builder/1.0 (offline data snapshot)";

function parseWordList(file) {
  const src = readFileSync(join(ROOT, file), "utf8");
  return [...src.matchAll(/\{ word: "([^"]+)", tier: "([^"]+)", category: "([^"]+)" \}/g)].map(
    (m) => ({ word: m[1], tier: m[2], category: m[3] }),
  );
}

const lists = Object.fromEntries(
  Object.entries(WORD_LIST_FILES).map(([lang, file]) => [lang, parseWordList(file)]),
);
const categoriesByLang = Object.fromEntries(
  Object.entries(lists).map(([lang, entries]) => [
    lang,
    new Map(entries.map((e) => [e.word.toLocaleUpperCase(lang), e.category])),
  ]),
);

const sourceEntries = lists[WORD_SOURCE_LANG].filter((e) => e.tier !== "uzman");
const langs = DILLIDUDUK_LANGUAGES;

const values = sourceEntries.map((e) => `"${e.word.toLowerCase()}"@${WORD_SOURCE_LANG}`).join(" ");
const langFields = langs
  .map(
    (l) => `
  OPTIONAL { ?item rdfs:label ?l_${l.lang} FILTER(lang(?l_${l.lang}) = "${l.wikidata}") }
  OPTIONAL { ?item schema:description ?d_${l.lang} FILTER(lang(?d_${l.lang}) = "${l.wikidata}") }`,
  )
  .join("");
const selectFields = langs.map((l) => `?l_${l.lang} ?d_${l.lang}`).join(" ");
const query = `
SELECT ?anchor ?item ?sl ${selectFields} WHERE {
  VALUES ?anchor { ${values} }
  ?item rdfs:label ?anchor .${langFields}
  ?item wikibase:sitelinks ?sl .
}`;

console.log(`Wikidata sorgusu: ${sourceEntries.length} aday (${WORD_SOURCE_LANG}) × ${langs.length} dil...`);
const res = await fetch(SPARQL, {
  method: "POST",
  headers: {
    "Content-Type": "application/x-www-form-urlencoded",
    Accept: "application/sparql-results+json",
    "User-Agent": UA,
  },
  body: new URLSearchParams({ query }),
});
if (!res.ok) throw new Error(`WDQS HTTP ${res.status}`);
const json = await res.json();
const keys = ["anchor", "item", "sl", ...langs.flatMap((l) => [`l_${l.lang}`, `d_${l.lang}`])];
const rows = json.results.bindings.map((b) =>
  Object.fromEntries(keys.map((k) => [k, b[k]?.value ?? null])),
);
console.log(`Dönen satır: ${rows.length}`);

const byAnchor = new Map();
for (const r of rows) {
  const k = (r.anchor ?? "").toLowerCase();
  if (!k) continue;
  if (!byAnchor.has(k)) byAnchor.set(k, new Map());
  byAnchor.get(k).set(r.item, r);
}

const single = (s) => typeof s === "string" && s.length > 0 && !s.includes(" ");
const scoreCandidate = (r, category) => {
  let score = 0;
  for (const l of langs) {
    if (l.lang === WORD_SOURCE_LANG) continue;
    const label = r[`l_${l.lang}`];
    if (!single(label)) continue;
    const known = categoriesByLang[l.lang]?.get(label.toLocaleUpperCase(l.lang));
    if (known === category) score += 3;
    else if (known) score += 1;
  }
  const desc = r[`d_${WORD_SOURCE_LANG}`];
  if (desc && !desc.startsWith("(")) score += 1;
  return score;
};

const words = [];
const missing = [];
for (const entry of sourceEntries) {
  const anchor = entry.word.toLowerCase();
  const candidates = [...(byAnchor.get(anchor)?.values() ?? [])];
  const complete = candidates.filter((r) =>
    langs.every((l) => single(r[`l_${l.lang}`]) && typeof r[`d_${l.lang}`] === "string" && r[`d_${l.lang}`].length > 0),
  );
  if (complete.length === 0) {
    missing.push(entry.word);
    continue;
  }
  complete.sort(
    (a, b) =>
      scoreCandidate(b, entry.category) - scoreCandidate(a, entry.category) ||
      Number(b.sl) - Number(a.sl),
  );
  const best = complete[0];
  const id = anchor.replace(/[^a-z0-9]+/g, "-");
  const wordRecord = {};
  const glossRecord = {};
  for (const l of langs) {
    wordRecord[l.lang] = best[`l_${l.lang}`].toLocaleUpperCase(l.uppercaseLocale);
    glossRecord[l.lang] = best[`d_${l.lang}`].trim();
  }
  words.push({
    id,
    category: entry.category,
    tier: entry.tier,
    qid: best.item.split("/").pop(),
    words: wordRecord,
    gloss: glossRecord,
  });
}

words.sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
const byTier = words.reduce((acc, w) => ((acc[w.tier] = (acc[w.tier] ?? 0) + 1), acc), {});

const first = langs[0].lang;
const others = langs.slice(1).map((l) => l.lang);
const recordLine = (obj) =>
  `{ ${Object.entries(obj)
    .map(([k, v]) => `${k}: ${JSON.stringify(v)}`)
    .join(", ")} }`;

const output = `/**
 * dilliduduk-words — DilliDüdük üç dilli kelime tablosu (PAYLAŞILAN, saf).
 *
 * OTOMATİK ÜRETİLDİ: \`bun tools/build-dilliduduk-words.mjs\`
 * Kaynak: Wikidata (CC0) etiketleri + kısa açıklamaları (schema:description);
 * aday kelimeler mevcut shared kelime listelerinden gelir. Repo'ya commit edilir;
 * runtime'da internet gerekmez. Yeni dil: tools/dilliduduk/config.mjs + yeniden üret.
 *
 * Toplam ${words.length} kavram (${Object.entries(byTier)
   .map(([k, v]) => `${k} ${v}`)
   .join(" · ")}). Dil sütunları: ${langs.map((l) => l.lang).join(" / ")}.
 */
import type { Language } from "./language";

export type DilliTier = "kolay" | "orta" | "zor";

export interface DilliWord {
  id: string;
  category: string;
  tier: DilliTier;
  /** Kelime karşılıkları (dil başına, büyük harf). */
  words: Record<Language, string>;
  /** Kısa anlam (dil başına, Wikidata açıklaması) — "Anlam Avı" ipucu. */
  gloss: Record<Language, string>;
}

export const DILLIDUDUK_WORDS: readonly DilliWord[] = [
${words
  .map(
    (w) =>
      `  { id: ${JSON.stringify(w.id)}, category: ${JSON.stringify(w.category)}, tier: ${JSON.stringify(w.tier)}, words: ${recordLine(w.words)}, gloss: ${recordLine(w.gloss)} },`,
  )
  .join("\n")}
];
`;

writeFileSync(join(ROOT, WORDS_OUTPUT), output);
console.log(`Yazıldı: ${WORDS_OUTPUT} — ${words.length} kelime (${JSON.stringify(byTier)}), eksik: ${missing.length}`);
if (missing.length > 0) console.log(`Eksik (bir dilde etiket/anlam yok): ${missing.slice(0, 40).join(", ")}${missing.length > 40 ? " …" : ""}`);
void first;
void others;
