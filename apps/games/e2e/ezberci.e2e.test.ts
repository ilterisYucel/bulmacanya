/**
 * Ezberci e2e — 3 mod × 3 kademe + kilit cezası + sürükle-bırak + Fırtına.
 *
 * Çalıştırma: DD_E2E=1 bun test apps/games/e2e/ezberci.e2e.test.ts
 * Dev server: `bun run dev` (http://localhost:5173).
 */
import { afterAll, afterEach, beforeAll, describe, expect, test } from "bun:test";
import type { Browser, BrowserContext, Page } from "playwright-core";
import { BASE, launchBrowser } from "./lib";

const RUN = process.env.DD_E2E === "1";

interface Snap {
  mode: string;
  language: string;
  tier: string;
  levelNo: number;
  phase: "playing" | "victory" | "gameover";
  wordIndex: number;
  wordCount: number;
  wordLength: number;
  board: string[];
  open: number[];
  answer: (string | null)[];
  opens: number;
  totalOpens: number;
  wrongLocks: number;
  score: number;
  windowM: number;
  timeLeft: number | null;
  feedback: string | null;
  solutionWords: string[];
  target: string;
}
interface Bridge {
  getSnapshot(): Snap;
  placeLetter(slot: number, letter: string): void;
  clearSlot(slot: number): void;
  lock(): void;
}

const snap = (page: Page): Promise<Snap> =>
  page.evaluate(() =>
    (window as unknown as { __ezberci: Bridge }).__ezberci.getSnapshot(),
  );

const coins = (page: Page): Promise<number> =>
  page.evaluate(() => {
    try {
      return Number(JSON.parse(localStorage.getItem("bc.profile") ?? "{}").coins ?? 0);
    } catch {
      return 0;
    }
  });

async function openHub(page: Page, forceLocks = false): Promise<void> {
  await page.addInitScript(
    ({ force }) => {
      if (force) localStorage.setItem("bc.dev.forceLocks", "1");
    },
    { force: forceLocks },
  );
  await page.goto(BASE, { waitUntil: "networkidle" });
  await page.locator(".game-card", { hasText: "Ezberci" }).click();
}

async function launch(page: Page, modeLabel: string, tier: string): Promise<void> {
  await page
    .locator("ion-card", { hasText: modeLabel })
    .locator("ion-button[size=small]", { hasText: tier })
    .click();
  await page.waitForFunction(
    () => Boolean((window as unknown as { __ezberci?: unknown }).__ezberci),
    null,
    { timeout: 20000 },
  );
  await page.waitForFunction(
    () => (window as unknown as { __ezberci: Bridge }).__ezberci.getSnapshot().wordLength > 0,
    null,
    { timeout: 20000 },
  );
}

/** Cevap yuvalarını verilen kelimeyle doldur ve kilitle. */
async function enterWord(page: Page, word: string): Promise<void> {
  for (let i = 0; i < word.length; i++) {
    await page.evaluate(
      ({ slot, ch }) =>
        (window as unknown as { __ezberci: Bridge }).__ezberci.placeLetter(slot, ch),
      { slot: i, ch: word[i]! },
    );
  }
  await page.locator("[data-ezberci-lock]").click();
}

async function solveLevel(page: Page): Promise<Snap> {
  let s = await snap(page);
  for (let word = 0; word < s.wordCount; word++) {
    s = await snap(page);
    if (s.phase !== "playing") break;
    await enterWord(page, s.target);
  }
  return snap(page);
}

const MODES: Array<{ label: string; id: string }> = [
  { label: "Sıralı", id: "sirali" },
  { label: "Karışık", id: "karisik" },
  { label: "Fırtına", id: "firtina" },
];

const TIERS: Array<{ label: string; m: number }> = [
  { label: "Kolay", m: 3 },
  { label: "Orta", m: 2 },
  { label: "Zor", m: 1 },
];

describe.skipIf(!RUN)("Ezberci e2e — 3 mod × 3 kademe", () => {
  let browser: Browser;
  const contexts: BrowserContext[] = [];

  beforeAll(async () => {
    browser = await launchBrowser();
  });

  afterEach(async () => {
    while (contexts.length > 0) await contexts.pop()!.close();
  });

  afterAll(async () => {
    await browser?.close();
  });

  const newPage = async (forceLocks = false): Promise<Page> => {
    const context = await browser.newContext();
    contexts.push(context);
    const page = await context.newPage();
    await openHub(page, forceLocks);
    return page;
  };

  for (const mode of MODES) {
    for (const tier of TIERS) {
      test(`${mode.label}/${tier.label}: 5 kelime → zafer + coin`, async () => {
        const page = await newPage();
        const before = await coins(page);
        await launch(page, mode.label, tier.label);

        const start = await snap(page);
        expect(start.mode).toBe(mode.id);
        expect(start.tier).toBe(tier.label.toLowerCase());
        expect(start.wordCount).toBe(5);
        expect(start.wordIndex).toBe(0);
        expect(start.windowM).toBe(tier.m);
        expect(start.solutionWords).toHaveLength(5);
        if (mode.id === "firtina") expect(start.timeLeft).toBeGreaterThan(0);
        else expect(start.timeLeft).toBeNull();

        const end = await solveLevel(page);
        expect(end.phase).toBe("victory");
        expect(end.wordIndex).toBe(4);
        expect(end.score).toBeGreaterThan(0);
        expect(await coins(page)).toBe(before + 1);
      }, 90000);
    }
  }

  test("yanlış kilit: +2 açma, kelime geçmez", async () => {
    const page = await newPage();
    await launch(page, "Sıralı", "Kolay");
    const start = await snap(page);
    // İki farklı harfin yerini değiştirerek yanlış sıralama üret.
    const letters = [...start.target];
    let swapped = false;
    for (let i = 0; i < letters.length - 1; i++) {
      if (letters[i] !== letters[i + 1]) {
        [letters[i], letters[i + 1]] = [letters[i + 1]!, letters[i]!];
        swapped = true;
        break;
      }
    }
    expect(swapped).toBe(true);
    await enterWord(page, letters.join(""));
    const after = await snap(page);
    expect(after.wordIndex).toBe(0);
    expect(after.wrongLocks).toBe(1);
    expect(after.opens).toBe(2);
    expect(after.feedback ?? "").toContain("Yanlış");
  }, 60000);

  test("eksik cevap kilitlemez", async () => {
    const page = await newPage();
    await launch(page, "Sıralı", "Kolay");
    const start = await snap(page);
    await page.evaluate(
      ({ ch }) => (window as unknown as { __ezberci: Bridge }).__ezberci.placeLetter(0, ch),
      { ch: start.target[0]! },
    );
    // Kilitle butonu eksik cevapta devre dışı.
    const btn = page.locator("[data-ezberci-lock]");
    expect(await btn.isDisabled()).toBe(true);
    const after = await snap(page);
    expect(after.wordIndex).toBe(0);
  }, 60000);

  test("sürükle-bırak: tepsi harfi cevap yuvasına iner", async () => {
    const page = await newPage();
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(String(e)));
    await launch(page, "Sıralı", "Kolay");
    const start = await snap(page);
    const letter = start.target[0]!;

    const source = await page.getByRole("button", { name: `Harf ${letter}` }).boundingBox();
    const slot = await page.locator('[data-ezberci-slot="0"]').boundingBox();
    expect(source).not.toBeNull();
    expect(slot).not.toBeNull();

    await page.mouse.move(source!.x + source!.width / 2, source!.y + source!.height / 2);
    await page.mouse.down();
    await page.mouse.move(slot!.x + slot!.width / 2, slot!.y + slot!.height / 2, { steps: 8 });
    await page.mouse.up();

    const after = await snap(page);
    expect(after.answer[0]).toBe(letter);
    expect(errors).toEqual([]);
  }, 60000);

  test("fırtına: süre azalır, pencere otomatik kayar", async () => {
    const page = await newPage();
    await launch(page, "Fırtına", "Orta");
    const first = await snap(page);
    expect(first.timeLeft).toBeGreaterThan(80);
    expect(first.open).toEqual([]);

    await page.waitForTimeout(3000);
    const later = await snap(page);
    expect(later.timeLeft!).toBeLessThan(first.timeLeft!);
    // Otomatik pencere en az bir harf açmış olmalı.
    expect(later.open.length).toBeGreaterThan(0);
    expect(later.phase).toBe("playing");
  }, 60000);


  test("EN içerik: dil ayarı EN iken İngilizce kelimelerle oynanır", async () => {
    const context = await browser.newContext();
    contexts.push(context);
    const page = await context.newPage();
    await page.addInitScript(() => {
      localStorage.setItem(
        "bc.settings",
        JSON.stringify({ lang: "en", theme: "system", sound: true }),
      );
    });
    await page.goto(BASE, { waitUntil: "networkidle" });
    await page.locator(".game-card", { hasText: "Ezberci" }).click();
    await launch(page, "Ordered", "Easy");

    const state = await snap(page);
    expect(state.language).toBe("en");
    for (const ch of state.target) expect(/^[A-Z]$/.test(ch)).toBe(true);
    expect(state.solutionWords.every((w) => /^[A-Z]+$/.test(w))).toBe(true);

    const end = await solveLevel(page);
    expect(end.phase).toBe("victory");
    expect(await coins(page)).toBe(1);
  }, 60000);

  test("360×640: board + yuvalar + tepsi görünür", async () => {
    const context = await browser.newContext({ viewport: { width: 360, height: 640 } });
    contexts.push(context);
    const page = await context.newPage();
    await openHub(page);
    await launch(page, "Sıralı", "Zor");

    const state = await snap(page);
    expect(state.wordLength).toBeGreaterThanOrEqual(6);
    expect(await page.locator("[data-ezberci-slot]").count()).toBe(state.wordLength);
    expect(await page.locator("[data-ezberci-tile]").count()).toBe(state.board.length);
    expect(await page.getByRole("button", { name: /^Harf ./ }).count()).toBeGreaterThanOrEqual(29);

    const answer = await page.locator('[data-ezberci-slot="0"]').boundingBox();
    const tray = await page.getByRole("button", { name: "Harf A" }).boundingBox();
    expect(answer).not.toBeNull();
    expect(tray).not.toBeNull();
    expect(tray!.y).toBeGreaterThan(answer!.y);
  }, 60000);
});
