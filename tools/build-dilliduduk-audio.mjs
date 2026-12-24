/**
 * build-dilliduduk-audio — DilliDüdük telaffuz MP3'leri (build-time, offline bundle).
 *
 * Çalıştırma: `bun tools/build-dilliduduk-audio.mjs [--force]`
 * Gereksinim: edge-tts (ücretsiz, anahtarsız) — ör.
 *   `python3 -m venv .venv && .venv/bin/pip install edge-tts`
 *   `EDGE_TTS=.venv/bin/edge-tts bun tools/build-dilliduduk-audio.mjs`
 *
 * Dil-parametreli: `tools/dilliduduk/config.mjs` içindeki her dilin `ttsVoice`'u
 * ile `apps/games/src/dilliduduk/assets/audio/{lang}/{id}.mp3` üretir; mevcut
 * dosyaları atlar (artımlı — yeni dil sadece kendi dosyalarını üretir).
 * Ayrıca `ui/audioManifest.ts` (Vite asset URL haritası) yazılır.
 */
import { spawn } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import {
  AUDIO_DIR,
  AUDIO_MANIFEST,
  DILLIDUDUK_LANGUAGES,
  WORDS_OUTPUT,
} from "./dilliduduk/config.mjs";

const ROOT = process.cwd();
const EDGE_TTS = process.env.EDGE_TTS || "edge-tts";
const FORCE = process.argv.includes("--force");
const CONCURRENCY = 6;

function parseWords() {
  const src = readFileSync(join(ROOT, WORDS_OUTPUT), "utf8");
  const out = [];
  for (const m of src.matchAll(
    /id: "([^"]+)", category: "[^"]+", tier: "[^"]+", words: \{ ([^}]+) \}/g,
  )) {
    const id = m[1];
    const row = {};
    for (const pair of m[2].split(",")) {
      const kv = pair.match(/(\w+): "([^"]+)"/);
      if (kv) row[kv[1]] = kv[2];
    }
    for (const l of DILLIDUDUK_LANGUAGES) {
      if (row[l.lang]) out.push({ lang: l.lang, voice: l.ttsVoice, locale: l.uppercaseLocale, id, text: row[l.lang] });
    }
  }
  return out;
}

function runEdgeTts(job) {
  return new Promise((resolve) => {
    const out = join(ROOT, AUDIO_DIR, job.lang, `${job.id}.mp3`);
    const child = spawn(
      EDGE_TTS,
      ["--voice", job.voice, "--text", job.text, "--write-media", out, "--no-progress"],
      { stdio: ["ignore", "ignore", "pipe"] },
    );
    let err = "";
    child.stderr.on("data", (d) => (err += d.toString()));
    child.on("close", (code) => resolve({ ok: code === 0 && existsSync(out) && statSync(out).size > 0, err }));
  });
}

const jobs = parseWords();
const total = jobs.length;
let done = 0;
let generated = 0;
let failed = 0;
let index = 0;

for (const l of DILLIDUDUK_LANGUAGES) {
  mkdirSync(join(ROOT, AUDIO_DIR, l.lang), { recursive: true });
}

async function worker() {
  while (index < jobs.length) {
    const job = jobs[index++];
    const out = join(ROOT, AUDIO_DIR, job.lang, `${job.id}.mp3`);
    const exists = existsSync(out) && statSync(out).size > 0;
    if (exists && !FORCE) {
      done++;
      continue;
    }
    // edge-tts normal (küçük harf) metinle daha doğru okur (KEDİ → kedi).
    const text = job.text.toLocaleLowerCase(job.locale);
    let res = { ok: false, err: "" };
    for (let attempt = 0; attempt < 4 && !res.ok; attempt++) {
      if (attempt > 0) await new Promise((r) => setTimeout(r, 400 * attempt));
      res = await runEdgeTts({ ...job, text });
    }
    done++;
    if (res.ok) generated++;
    else {
      failed++;
      console.error(`HATA ${job.lang}/${job.id}: ${res.err.split("\n").slice(-1)[0]}`);
    }
    if (done % 25 === 0 || done === total) {
      console.log(`${done}/${total} (üretilen ${generated}, hata ${failed})`);
    }
  }
}
await Promise.all(Array.from({ length: CONCURRENCY }, () => worker()));

// Manifest (Vite asset URL haritası) — her zaman tamamı (dosya varsa satır).
const words = parseWords();
const seen = new Map();
for (const j of words) seen.set(`${j.lang}/${j.id}`, j);
const entries = [...seen.keys()].sort();
const manifest = `/**
 * audioManifest — DilliDüdük telaffuz MP3 URL haritası (OTOMATİK ÜRETİLDİ).
 * Kaynak: \`bun tools/build-dilliduduk-audio.mjs\` — elle düzenlemeyin.
 * Key: "\${lang}/\${wordId}" → Vite asset URL (offline bundle, runtime internet yok).
 */
const AUDIO_URLS: Record<string, string> = {
${entries
  .map(
    (key) =>
      `  ${JSON.stringify(key)}: new URL("../assets/audio/${key}.mp3", import.meta.url).href,`,
  )
  .join("\n")}
};

export function audioUrl(key: string): string | null {
  return AUDIO_URLS[key] ?? null;
}
`;
mkdirSync(dirname(join(ROOT, AUDIO_MANIFEST)), { recursive: true });
writeFileSync(join(ROOT, AUDIO_MANIFEST), manifest);

const sizes = DILLIDUDUK_LANGUAGES.map((l) => {
  const dir = join(ROOT, AUDIO_DIR, l.lang);
  const files = readdirSync(dir).filter((f) => f.endsWith(".mp3"));
  const bytes = files.reduce((a, f) => a + statSync(join(dir, f)).size, 0);
  return `${l.lang}: ${files.length} dosya, ${(bytes / 1024 / 1024).toFixed(2)} MB`;
});
console.log(`Bitti: ${entries.length} MP3, ${generated} yeni üretim, ${failed} hata`);
console.log(sizes.join(" · "));
