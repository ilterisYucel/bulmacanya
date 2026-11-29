/**
 * E2E ortak yardımcıları — üç oyun aynı dev server + chromium cache'ini kullanır.
 * Dev server: `DD_URL` (varsayılan http://localhost:5173).
 */
import { existsSync, readdirSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { chromium, type Browser } from "playwright-core";

export const BASE = process.env.DD_URL ?? "http://localhost:5173";

export const sleep = (ms: number): Promise<void> =>
  new Promise((resolve) => setTimeout(resolve, ms));

/** Yerel ms-playwright cache'i (sürüm farkı) — yoksa playwright'ın kendi yolu. */
export function chromePath(): string {
  if (process.env.DD_CHROME) return process.env.DD_CHROME;
  const cached = join(homedir(), ".cache/ms-playwright");
  try {
    const dir = readdirSync(cached)
      .filter((d) => d.startsWith("chromium-"))
      .sort()
      .at(-1);
    if (dir) {
      const path = join(cached, dir, "chrome-linux64/chrome");
      if (existsSync(path)) return path;
    }
  } catch {
    // cache yok — playwright kendi hatasını versin
  }
  return chromium.executablePath();
}

export async function launchBrowser(): Promise<Browser> {
  const res = await fetch(BASE).catch(() => null);
  if (res === null || !res.ok) throw new Error(`DD_E2E: dev server yok (${BASE})`);
  return chromium.launch({
    executablePath: chromePath(),
    headless: true,
    args: ["--no-sandbox"],
  });
}
