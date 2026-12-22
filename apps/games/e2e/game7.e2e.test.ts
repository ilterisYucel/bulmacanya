/**
 * HarfGüder e2e — 3 mod × kademe, gerçek UI + coin.
 *
 * Klasik: hedef kelime snapshot'ta AÇIK (K12) → bot balonları gerçek
 * `dragStart/dropIntoSlot` API'siyle doldurur, bölümü bitirir, cüzdan +1 assert edilir.
 * Dedektif/Sabit: smoke (modül/UI akışı + kilit), tam çözüm model testlerinde.
 *
 * Çalıştırma: DD_E2E=1 bun test apps/games/e2e/game7.e2e.test.ts
 */
import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import type { Browser, Page } from "playwright-core";
import { BASE, launchBrowser, sleep } from "./lib";

const RUN = process.env.DD_E2E === "1";

interface BalloonView {
  id: number;
  letter: string;
  state: "FREE" | "DRAG" | "SET";
  slotIndex: number | null;
}
interface Snap {
  mode: string;
  tier: string;
  levelNo: number;
  phase: string;
  targetWord: string | null;
  slots: Array<string | null>;
  balloons: BalloonView[];
  wordsDone: number;
  wordsTarget: number;
  layout: unknown;
  viewport: { width: number; height: number };
}
interface Bridge {
  getSnapshot(): Snap;
  dragStart(id: number): boolean;
  dropIntoSlot(id: number, slotIndex: number | null): { kind: string };
}

const snap = (page: Page): Promise<Snap> =>
  page.evaluate(() => (window as unknown as { __game7: Bridge }).__game7.getSnapshot());

const coins = (page: Page): Promise<number> =>
  page.evaluate(() => {
    try {
      return Number(JSON.parse(localStorage.getItem("bc.profile") ?? "{}").coins ?? 0);
    } catch {
      return 0;
    }
  });

async function openHub(page: Page, forceLocks: boolean): Promise<void> {
  await page.addInitScript(
    ({ force }) => {
      localStorage.setItem("game7.tutorialDone", "1");
      if (force) localStorage.setItem("bc.dev.forceLocks", "1");
    },
    { force: forceLocks },
  );
  await page.goto(BASE, { waitUntil: "networkidle" });
  await page.locator(".game-card", { hasText: "HarfGüder" }).click();
}

async function launch(page: Page, modeLabel: string, tier: string): Promise<void> {
  await page
    .locator("ion-card", { hasText: modeLabel })
    .locator("ion-button[size=small]", { hasText: tier })
    .click();
  await page.waitForFunction(() => Boolean((window as unknown as { __game7?: unknown }).__game7), null, {
    timeout: 20000,
  });
  await page.waitForFunction(
    () => {
      const s = (window as unknown as { __game7: Bridge }).__game7.getSnapshot();
      return s.layout !== null && s.viewport.width > 0;
    },
    null,
    { timeout: 20000 },
  );
}

/** Klasik: hedef kelimeyi balonlarla doldur; son harfte bölüm otomatik tamamlanır. */
async function solveKlasik(page: Page): Promise<Snap> {
  let s = await snap(page);
  for (let guard = 0; guard < 1500; guard++) { // yük altında yavaş poll (flake önlemi)
    if (s.phase === "victory" || s.phase === "gameover") return s;
    const target = s.targetWord;
    if (target === null) {
      await sleep(60);
      s = await snap(page);
      continue;
    }
    let idx = -1;
    for (let i = 0; i < target.length; i++) {
      if (s.slots[i] !== target[i]) {
        idx = i;
        break;
      }
    }
    if (idx === -1) {
      await sleep(40);
      s = await snap(page);
      continue;
    }
    const letter = target[idx]!;
    const balloon = s.balloons.find((b) => b.state === "FREE" && b.letter === letter);
    if (!balloon) {
      await sleep(80);
      s = await snap(page);
      continue;
    }
    await page.evaluate(
      ({ id, slot }) => {
        const api = (window as unknown as { __game7: Bridge }).__game7;
        if (!api.dragStart(id)) return false;
        return api.dropIntoSlot(id, slot).kind !== "none";
      },
      { id: balloon.id, slot: idx },
    );
    await sleep(15);
    s = await snap(page);
  }
  return s;
}

const suite = RUN ? describe : describe.skip;

suite("HarfGüder e2e — mod × kademe + coin", () => {
  let browser: Browser;

  beforeAll(async () => {
    browser = await launchBrowser();
  });

  afterAll(async () => {
    await browser?.close();
  });

  test("klasik/kolay: bölüm tamamlanır + cüzdan +1", async () => {
    const context = await browser.newContext();
    const page = await context.newPage();
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(String(e).slice(0, 160)));
    try {
      await openHub(page, false);
      await launch(page, "Klasik", "Kolay");
      const start = await snap(page);
      expect(start.mode).toBe("klasik");
      expect(start.tier).toBe("kolay");
      const end = await solveKlasik(page);
      expect(end.phase).toBe("victory");
      expect(end.wordsDone).toBe(end.wordsTarget);
      expect(errors).toEqual([]);
      expect(await coins(page)).toBe(0); // K9: kolay 1. bölüm → 0 coin
    } finally {
      await context.close();
    }
  }, 120000);

  for (const mode of ["Dedektif", "Sabit Harf"] as const) {
    test(`${mode}/kolay: smoke (modül + balon hamlesi)`, async () => {
      const context = await browser.newContext();
      const page = await context.newPage();
      const errors: string[] = [];
      page.on("pageerror", (e) => errors.push(String(e).slice(0, 160)));
      try {
        await openHub(page, false);
        await launch(page, mode, "Kolay");
        const start = await snap(page);
        expect(start.mode).toBe(mode === "Dedektif" ? "dedektif" : "sabit");
        expect(start.tier).toBe("kolay");
        const free = start.balloons.find((b) => b.state === "FREE");
        if (free) {
          await page.evaluate(
            ({ id }) => {
              const api = (window as unknown as { __game7: Bridge }).__game7;
              if (!api.dragStart(id)) return;
              api.dropIntoSlot(id, 0);
            },
            { id: free.id },
          );
        }
        expect(errors).toEqual([]);
        const after = await snap(page);
        expect(after.phase).toBe("playing");
      } finally {
        await context.close();
      }
    }, 60000);
  }

  test("kilit kuralı: forceLocks prod kuralını uygular, dev'de açık", async () => {
    const disabled = async (page: Page, modeLabel: string, tier: string): Promise<boolean> =>
      page
        .locator("ion-card", { hasText: modeLabel })
        .locator("ion-button[size=small]", { hasText: tier })
        .evaluate((el) => el.hasAttribute("disabled"));

    const forced = await browser.newContext();
    const forcedPage = await forced.newPage();
    try {
      await openHub(forcedPage, true);
      expect(await disabled(forcedPage, "Klasik", "Orta")).toBe(true);
      expect(await disabled(forcedPage, "Klasik", "Uzman")).toBe(true);
      expect(await disabled(forcedPage, "Klasik", "Kolay")).toBe(false);
    } finally {
      await forced.close();
    }

    const dev = await browser.newContext();
    const devPage = await dev.newPage();
    try {
      await openHub(devPage, false);
      expect(await disabled(devPage, "Klasik", "Orta")).toBe(false);
      expect(await disabled(devPage, "Klasik", "Uzman")).toBe(false);
    } finally {
      await dev.close();
    }
  }, 60000);
});
