/**
 * YolGezer e2e — 3 mod × 3 kademe gerçek UI + cüzdan + kilit.
 *
 * Her kombinasyon: hub → mod kartı → kademe butonu → `__isinci` köprüsü.
 * Çözüm: snapshot.solution adımları `move(dir)` ile sürülür (üretim garantisi).
 * Kilit: forceLocks=1 → Orta/Zor disabled; dev → açık.
 *
 * Çalıştırma: DD_E2E=1 bun test apps/games/e2e/isinci.e2e.test.ts
 */
import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import type { Browser, BrowserContext, Page } from "playwright-core";
import { BASE, launchBrowser } from "./lib";
import { calculateLayout, nodeCenter } from "../src/isinci/model/layout";

const RUN = process.env.DD_E2E === "1";

interface GridPos {
  x: number;
  y: number;
}
interface CellView {
  x: number;
  y: number;
  link: GridPos;
  control: string;
  visited: boolean;
}
interface Snap {
  mode: string;
  tier: string;
  levelNo: number;
  phase: "playing" | "victory";
  size: number;
  cells: CellView[];
  player: GridPos;
  goal: GridPos;
  moves: number;
  score: number;
  lastGain: number;
  solution: Array<{ from: GridPos; into: GridPos }>;
}
interface Bridge {
  getSnapshot(): Snap;
  move(dir: string): string;
}

const snap = (page: Page): Promise<Snap> =>
  page.evaluate(() =>
    (window as unknown as { __isinci: Bridge }).__isinci.getSnapshot(),
  );

const coins = (page: Page): Promise<number> =>
  page.evaluate(() => {
    try {
      return Number(JSON.parse(localStorage.getItem("bc.profile") ?? "{}").coins ?? 0);
    } catch {
      return 0;
    }
  });

async function openHub(
  page: Page,
  forceLocks: boolean,
): Promise<void> {
  await page.addInitScript(
    ({ force }) => {
      if (force) localStorage.setItem("bc.dev.forceLocks", "1");
    },
    { force: forceLocks },
  );
  await page.goto(BASE, { waitUntil: "networkidle" });
  await page.locator(".game-card", { hasText: "YolGezer" }).click();
}

async function launch(page: Page, modeLabel: string, tier: string): Promise<void> {
  await page
    .locator("ion-card", { hasText: modeLabel })
    .locator("ion-button[size=small]", { hasText: tier })
    .click();
  await page.waitForFunction(
    () => Boolean((window as unknown as { __isinci?: unknown }).__isinci),
    null,
    { timeout: 20000 },
  );
  await page.waitForFunction(
    () => (window as unknown as { __isinci: Bridge }).__isinci.getSnapshot().size > 0,
    null,
    { timeout: 20000 },
  );
}

function dirOf(from: GridPos, to: GridPos): string {
  if (to.x === from.x - 1 && to.y === from.y) return "up";
  if (to.x === from.x + 1 && to.y === from.y) return "down";
  if (to.y === from.y - 1 && to.x === from.x) return "left";
  if (to.y === from.y + 1 && to.x === from.x) return "right";
  throw new Error(`komşu değil: ${from.x},${from.y} → ${to.x},${to.y}`);
}

/** Ana çözüm zincirini gerçek `move` API'siyle oyna. */
async function solve(page: Page): Promise<Snap> {
  let s = await snap(page);
  for (const step of s.solution) {
    if (s.phase === "victory") break;
    expect(s.player).toEqual(step.from);
    const outcome = await page.evaluate(
      (dir) => (window as unknown as { __isinci: Bridge }).__isinci.move(dir),
      dirOf(s.player, step.into),
    );
    expect(["moved", "won"]).toContain(outcome);
    s = await snap(page);
  }
  return s;
}

describe.skipIf(!RUN)("YolGezer e2e — 3 mod × 3 kademe", () => {
  let browser: Browser;
  const contexts: BrowserContext[] = [];

  beforeAll(async () => {
    browser = await launchBrowser();
  });

  afterAll(async () => {
    for (const ctx of contexts) await ctx.close();
    await browser?.close();
  });

  const newPage = async (forceLocks = false): Promise<Page> => {
    const context = await browser.newContext();
    contexts.push(context);
    const page = await context.newPage();
    await openHub(page, forceLocks);
    return page;
  };

  const combos: Array<{ mode: string; label: string; tier: string; size: number }> = [
    { mode: "kesif", label: "Keşif", tier: "Kolay", size: 4 },
    { mode: "kesif", label: "Keşif", tier: "Orta", size: 6 },
    { mode: "kesif", label: "Keşif", tier: "Zor", size: 8 },
    { mode: "sis", label: "Sis", tier: "Kolay", size: 4 },
    { mode: "sis", label: "Sis", tier: "Orta", size: 6 },
    { mode: "sis", label: "Sis", tier: "Zor", size: 8 },
    { mode: "net", label: "Net", tier: "Kolay", size: 4 },
    { mode: "net", label: "Net", tier: "Orta", size: 6 },
    { mode: "net", label: "Net", tier: "Zor", size: 8 },
  ];

  for (const combo of combos) {
    test(`${combo.label}/${combo.tier}: bölüm çözülür + cüzdan +1`, async () => {
      const page = await newPage();
      const before = await coins(page);
      await launch(page, combo.label, combo.tier);

      const start = await snap(page);
      expect(start.mode).toBe(combo.mode);
      expect(start.tier).toBe(combo.tier.toLowerCase());
      expect(start.size).toBe(combo.size);
      expect(start.solution).toHaveLength(combo.size);

      const end = await solve(page);
      expect(end.phase).toBe("victory");
      expect(end.moves).toBe(combo.size);
      expect(end.lastGain).toBeGreaterThan(0);
      // K9: kolay 2 bölümde 1 (ilk bölüm 0), orta 1, zor 2
      const reward = combo.tier === "Kolay" ? 0 : combo.tier === "Orta" ? 1 : 2;
      expect(await coins(page)).toBe(before + reward);
    }, 60000);
  }

  test("gerçek dokunma: komşu düğüme tap ışınlanır", async () => {
    const page = await newPage();
    await launch(page, "Keşif", "Kolay");
    const before = await snap(page);
    const step = before.solution[0]!;
    const area = await page.locator("[data-canvas-area]").boundingBox();
    expect(area).not.toBeNull();
    const layout = calculateLayout(
      { width: area!.width, height: area!.height },
      before.size,
    );
    const c = nodeCenter(layout, before.size, step.into.x, step.into.y);
    await page.mouse.click(area!.x + c.x, area!.y + c.y);

    const after = await snap(page);
    expect(after.moves).toBe(1);
    const into = before.cells.find(
      (cell) => cell.x === step.into.x && cell.y === step.into.y,
    )!;
    expect(after.player).toEqual(into.link);
  }, 60000);

  test("ipucu: tuzak 1 coin, rota 2 coin — bakiye düşer", async () => {
    const context = await browser.newContext();
    contexts.push(context);
    const page = await context.newPage();
    await page.addInitScript(() => {
      localStorage.setItem("bc.profile", JSON.stringify({ coins: 5 }));
    });
    await page.goto(BASE, { waitUntil: "networkidle" });
    await page.locator(".game-card", { hasText: "YolGezer" }).click();
    await launch(page, "Keşif", "Zor");
    expect(await coins(page)).toBe(5);

    await page.locator('.game-screen__actions .game-action[title="İpucu"]').click();
    await page.getByRole("button", { name: /Tuzak Göster/ }).click();
    await page.waitForFunction(
      () =>
        (window as unknown as { __isinci: { getSnapshot(): { hintTraps: string[] } } })
          .__isinci.getSnapshot().hintTraps.length === 1,
      null,
      { timeout: 10000 },
    );
    expect(await coins(page)).toBe(4);

    await page.locator('.game-screen__actions .game-action[title="İpucu"]').click();
    await page.getByRole("button", { name: /Rota Adımı/ }).click();
    await page.waitForFunction(
      () =>
        Boolean(
          (window as unknown as { __isinci: { getSnapshot(): { hintStep: unknown } } })
            .__isinci.getSnapshot().hintStep,
        ),
      null,
      { timeout: 10000 },
    );
    expect(await coins(page)).toBe(2);
  }, 60000);

  test("kilit kuralı: forceLocks Orta/Zor'u kapatır, dev açar", async () => {
    const disabled = async (page: Page, modeLabel: string, tier: string): Promise<boolean> =>
      page
        .locator("ion-card", { hasText: modeLabel })
        .locator("ion-button[size=small]", { hasText: tier })
        .evaluate((el) => el.hasAttribute("disabled"));

    const locked = await newPage(true);
    expect(await disabled(locked, "Keşif", "Kolay")).toBe(false);
    expect(await disabled(locked, "Keşif", "Orta")).toBe(true);
    expect(await disabled(locked, "Keşif", "Zor")).toBe(true);

    const dev = await newPage(false);
    expect(await disabled(dev, "Keşif", "Orta")).toBe(false);
    expect(await disabled(dev, "Keşif", "Zor")).toBe(false);
  }, 60000);
});
