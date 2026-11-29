/**
 * Düşenin Dostu e2e — gerçek app UI'ında 3 mod × 3 zorluk geçilebilirlik.
 *
 * Neden sadece bu: model matrisi (bot.test.ts, G3_FULL=1) üretim geometrisini
 * 300/300 ispatlar; e2e'nin eşsiz değeri UI katmanı — hub'dan mod/zorluk
 * wiring'i, tap→dünya koordinat eşlemesi, canvas/layout, gerçek-zaman döngüsü.
 * Hedef: her kombinasyonda ilk kat + salınım ortası floorUp'ı (floor ≥ 2).
 *
 * Çalıştırma (dev server açıkken):
 *   DD_E2E=1 bun test apps/games/e2e/dusenin-dostu.e2e.test.ts
 * Varsayılan `bun test` bu dosyayı SKIP eder (env kapısı).
 */
import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { existsSync, readdirSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { chromium, type Browser } from "playwright-core";
import { botInput } from "../src/dusenin-dostu/model/bot";
import type { GameState } from "../src/dusenin-dostu/model/types";

const RUN = process.env.DD_E2E === "1";
const BASE = process.env.DD_URL ?? "http://localhost:5173";
const FLOOR_GOAL = 2;

interface Snapshot {
  state: GameState;
  mode: string;
  difficulty: string;
  phase: "playing" | "gameover";
  viewport: { width: number; height: number };
  layout: unknown;
}

interface Bridge {
  getSnapshot(): Snapshot;
  tap(brickId: number | null): string;
}

type Page = import("playwright-core").Page;

const COMBOS: Array<{ mode: string; difficulty: "kolay" | "orta" | "zor"; modeLabel: string; tier: string }> = [
  { mode: "endless", difficulty: "kolay", modeLabel: "Sonsuz Tırmanış", tier: "Kolay" },
  { mode: "endless", difficulty: "orta", modeLabel: "Sonsuz Tırmanış", tier: "Orta" },
  { mode: "endless", difficulty: "zor", modeLabel: "Sonsuz Tırmanış", tier: "Zor" },
  { mode: "time", difficulty: "kolay", modeLabel: "Zamana Karşı", tier: "Kolay" },
  { mode: "time", difficulty: "orta", modeLabel: "Zamana Karşı", tier: "Orta" },
  { mode: "time", difficulty: "zor", modeLabel: "Zamana Karşı", tier: "Zor" },
  { mode: "daily", difficulty: "kolay", modeLabel: "Günlük Kule", tier: "Kolay" },
  { mode: "daily", difficulty: "orta", modeLabel: "Günlük Kule", tier: "Orta" },
  { mode: "daily", difficulty: "zor", modeLabel: "Günlük Kule", tier: "Zor" },
];

const sleep = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));

/** Yerel ms-playwright cache'i (sürüm farkı) — yoksa playwright'ın kendi yolu. */
function chromePath(): string {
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

async function snapshot(page: Page): Promise<Snapshot> {
  return page.evaluate(() => (window as unknown as { __duseninDostu: Bridge }).__duseninDostu.getSnapshot());
}

async function launch(page: Page, modeLabel: string, tier: string): Promise<void> {
  await page.goto(BASE, { waitUntil: "networkidle" });
  await page.locator(".game-card", { hasText: "Düşenin Dostu" }).click();
  await page.locator("ion-card", { hasText: modeLabel }).locator("ion-button[size=small]", { hasText: tier }).click();
  // Modül hazır + canvas alanı bağlanmış (gerçek dünya ölçüsü) olmalı.
  await page.waitForFunction(
    () => {
      const api = (window as unknown as { __duseninDostu?: Bridge }).__duseninDostu;
      if (!api) return false;
      const s = api.getSnapshot();
      return s.layout !== null && s.viewport.width > 0;
    },
    null,
    { timeout: 20000 },
  );
}

/** Bot gerçek-zamanlı oynar: snapshot → botInput → tap (≈50 Hz). */
async function play(page: Page): Promise<Snapshot> {
  const deadline = Date.now() + 60000;
  let last = await snapshot(page);
  while (Date.now() < deadline) {
    if (last.phase === "gameover" || last.state.floor >= FLOOR_GOAL) return last;
    const input = botInput(last.state);
    if (input !== null) {
      await page.evaluate(
        (brickId) =>
          (window as unknown as { __duseninDostu: Bridge }).__duseninDostu.tap(brickId),
        input.brickId,
      );
    }
    await sleep(20);
    last = await snapshot(page);
  }
  return last;
}

const suite = RUN ? describe : describe.skip;

suite("Düşenin Dostu e2e — mod × zorluk geçilebilirlik", () => {
  let browser: Browser;

  beforeAll(async () => {
    const res = await fetch(BASE).catch(() => null);
    if (res === null || !res.ok) throw new Error(`DD_E2E: dev server yok (${BASE})`);
    browser = await chromium.launch({
      executablePath: chromePath(),
      headless: true,
      args: ["--no-sandbox"],
    });
  });

  afterAll(async () => {
    await browser?.close();
  });

  for (const combo of COMBOS) {
    test(
      `${combo.mode}/${combo.difficulty}: hub → gerçek UI → floor ≥ ${FLOOR_GOAL}`,
      async () => {
        const context = await browser.newContext();
        const page = await context.newPage();
        const errors: string[] = [];
        page.on("pageerror", (e) => errors.push(String(e).slice(0, 160)));
        try {
          await page.addInitScript(() => localStorage.setItem("dusenin-dostu.tutorialDone", "1"));
          await launch(page, combo.modeLabel, combo.tier);

          const start = await snapshot(page);
          expect(start.mode).toBe(combo.mode);
          expect(start.difficulty).toBe(combo.difficulty);

          const end = await play(page);
          expect(end.phase).not.toBe("gameover");
          expect(end.state.floor).toBeGreaterThanOrEqual(FLOOR_GOAL);
          expect(errors).toEqual([]);
        } finally {
          await context.close();
        }
      },
      120000,
    );
  }

  test("kademe kilidi: prod kuralı + dev bypass", async () => {
    const disabled = async (page: Page, modeLabel: string, tier: string): Promise<boolean> =>
      page
        .locator("ion-card")
        .filter({ has: page.locator("ion-card-title", { hasText: modeLabel }) })
        .locator("ion-button[size=small]", { hasText: tier })
        .evaluate((el) => el.hasAttribute("disabled"));

    const openHub = async (force: boolean, best: unknown) => {
      const context = await browser.newContext();
      const page = await context.newPage();
      await page.addInitScript(
        ({ force, best }) => {
          localStorage.setItem("dusenin-dostu.tutorialDone", "1");
          if (force) localStorage.setItem("bc.dev.forceLocks", "1");
          localStorage.setItem("dusenin-dostu.best", JSON.stringify(best));
        },
        { force, best },
      );
      await page.goto(BASE, { waitUntil: "networkidle" });
      await page.locator(".game-card", { hasText: "Düşenin Dostu" }).click();
      return { context, page };
    };

    const locked = await openHub(true, {});
    try {
      expect(await disabled(locked.page, "Sonsuz Tırmanış", "Kolay")).toBe(false);
      expect(await disabled(locked.page, "Sonsuz Tırmanış", "Orta")).toBe(true);
      expect(await disabled(locked.page, "Sonsuz Tırmanış", "Zor")).toBe(true);
    } finally {
      await locked.context.close();
    }

    const unlocked = await openHub(true, { endless: { kolay: 10 } });
    try {
      expect(await disabled(unlocked.page, "Sonsuz Tırmanış", "Orta")).toBe(false);
      expect(await disabled(unlocked.page, "Sonsuz Tırmanış", "Zor")).toBe(true);
    } finally {
      await unlocked.context.close();
    }

    const dev = await openHub(false, {});
    try {
      expect(await disabled(dev.page, "Sonsuz Tırmanış", "Orta")).toBe(false);
      expect(await disabled(dev.page, "Sonsuz Tırmanış", "Zor")).toBe(false);
    } finally {
      await dev.context.close();
    }
  }, 90000);
});
