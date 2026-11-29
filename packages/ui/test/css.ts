/** Test yardımcısı: CSS metninden seçici bloklarındaki custom property'leri okur. */
import { readFileSync } from "node:fs";
import { join } from "node:path";

export function readCss(file: string): string {
  return readFileSync(join(import.meta.dir, "..", "src", file), "utf8");
}

function escapeRegExp(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/** Verilen seçicinin gövdesindeki `--ad: değer;` çiftlerini döner. */
export function declarations(css: string, selector: string): Map<string, string> {
  const match = css.match(new RegExp(`${escapeRegExp(selector)}\\s*\\{([^}]*)\\}`));
  if (!match) throw new Error(`seçici bulunamadı: ${selector}`);
  const out = new Map<string, string>();
  for (const m of match[1]!.matchAll(/(--[\w-]+)\s*:\s*([^;]+);/g)) {
    out.set(m[1]!, m[2]!.trim());
  }
  return out;
}
