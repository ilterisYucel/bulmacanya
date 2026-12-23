/**
 * DesenÇarkı e2e — 3 mod × 3 kademe + gizli/turbo + tuzak + ipucu + sürükleme.
 *
 * Çalıştırma: DD_E2E=1 bun test apps/games/e2e/desen-carki.e2e.test.ts
 * Dev server: `bun run dev` (http://localhost:5173).
 */
import { afterAll, afterEach, beforeAll, describe, expect, test } from "bun:test";
import type { Browser, BrowserContext, Page } from "playwright-core";
import { BASE, launchBrowser } from "./lib";
import { calculateLayout, ringRadius } from "../src/desen-carki/model/layout";

const RUN = process.env.DD_E2E === "1";

interface Snap {
  mode: string;
  tier: string;
  levelNo: number;
  phase: "playing" | "victory" | "gameover";
  targetsHidden: boolean;
  timeLeft: number | null;
  rings: number;
  slots: number[];
  shapes: string[][];
  rotations: number[];
  rays: string[];
  targets: Record<string, string>;
  rayComplete: boolean[];
  rayRings: boolean[][];
  solution: number[];
  traps: (number | null)[];
  moves: number;
  score: number;
  lastGain: number;
  preview: number[] | null;
}
interface Bridge {
  getSnapshot(): Snap;
  setRotation(ring: number, value: number): void;
}

const snap = (page: Page): Promise<Snap> =>
  page.evaluate(() =>
    (window as unknown as { __desencarki: Bridge }).__desencarki.getSnapshot(),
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
  await page.locator(".game-card", { hasText: "DesenÇarkı" }).click();
}

async function launch(page: Page, modeLabel: string, tier: string): Promise<void> {
  await page
    .locator("ion-card", { hasText: modeLabel })
    .locator("ion-button[size=small]", { hasText: tier })
    .click();
  await page.waitForFunction(
    () => Boolean((window as unknown as { __desencarki?: unknown }).__desencarki),
    null,
    { timeout: 20000 },
  );
  await page.waitForFunction(
    () => (window as unknown as { __desencarki: Bridge }).__desencarki.getSnapshot().rings > 0,
    null,
    { timeout: 20000 },
  );
}

/** Halka dönüşlerini toplu uygula (tuzak/çözüm durumları). */
async function setAll(page: Page, rotations: readonly number[]): Promise<void> {
  for (let ring = 0; ring < rotations.length; ring++) {
    await page.evaluate(
      ({ ring, value }) =>
        (window as unknown as { __desencarki: Bridge }).__desencarki.setRotation(ring, value),
      { ring, value: rotations[ring]! },
    );
  }
}

async function solve(page: Page): Promise<Snap> {
  const s = await snap(page);
  await setAll(page, s.solution);
  return snap(page);
}

const MODES: Array<{ label: string; id: string }> = [
  { label: "Açık", id: "acik" },
  { label: "Gizli", id: "gizli" },
  { label: "Turbo", id: "turbo" },
];

const TIERS: Array<{
  label: string;
  rings: number;
  slots: number[];
  rays: number;
}> = [
  { label: "Kolay", rings: 3, slots: [16, 24, 32], rays: 2 },
  { label: "Orta", rings: 3, slots: [16, 24, 32], rays: 3 },
  { label: "Zor", rings: 4, slots: [16, 24, 32, 40], rays: 4 },
];

describe.skipIf(!RUN)("DesenÇarkı e2e — 3 mod × 3 kademe", () => {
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
      test(`${mode.label}/${tier.label}: çözülür + cüzdan +1`, async () => {
        const page = await newPage();
        const before = await coins(page);
        await launch(page, mode.label, tier.label);

        const start = await snap(page);
        expect(start.mode).toBe(mode.id);
        expect(start.tier).toBe(tier.label.toLowerCase());
        expect(start.rings).toBe(tier.rings);
        expect(start.slots).toEqual(tier.slots);
        expect(start.rays).toHaveLength(tier.rays);
        expect(start.rayComplete).toHaveLength(tier.rays);
        expect(start.moves).toBe(0);
        expect(start.phase).toBe("playing");
        if (tier.label === "Kolay") {
          expect(start.traps.every((t) => t === null)).toBe(true); // R2: kolay tuzaksız
        } else {
          expect(start.traps.every((t) => t !== null)).toBe(true);
        }
        if (mode.id !== "gizli") expect(start.targetsHidden).toBe(false);
        if (mode.id === "turbo") expect(start.timeLeft).toBeGreaterThan(0);
        else expect(start.timeLeft).toBeNull();

        const end = await solve(page);
        expect(end.phase).toBe("victory");
        expect(end.rayComplete.every(Boolean)).toBe(true);
        expect(end.lastGain).toBeGreaterThan(0);
        // K9: kolay 2 bölümde 1 (ilk bölüm 0), orta 1, zor 2
        const reward = tier.label === "Kolay" ? 0 : tier.label === "Orta" ? 1 : 2;
        expect(await coins(page)).toBe(before + reward);
      }, 60000);
    }
  }

  test("gizli mod: hedefler 5 sn sonra saklanır", async () => {
    const page = await newPage();
    await launch(page, "Gizli", "Orta");
    const start = await snap(page);
    expect(start.targetsHidden).toBe(false);
    await page.waitForFunction(
      () =>
        (window as unknown as { __desencarki: Bridge }).__desencarki.getSnapshot()
          .targetsHidden,
      null,
      { timeout: 9000 },
    );
    expect((await snap(page)).targetsHidden).toBe(true);
  }, 30000);

  test("turbo mod: süre azalır", async () => {
    const page = await newPage();
    await launch(page, "Turbo", "Orta");
    const first = await snap(page);
    expect(first.timeLeft).toBeGreaterThan(80);
    await page.waitForTimeout(1300);
    const later = await snap(page);
    expect(later.timeLeft!).toBeLessThan(first.timeLeft!);
    expect(later.phase).toBe("playing");
  }, 30000);

  for (const tier of TIERS.slice(1)) {
    test(`açık/${tier.label} tuzak: ${tier.rays - 1} ışın yanar, son ışın yanmaz (K11)`, async () => {
      const page = await newPage();
      await launch(page, "Açık", tier.label);
      const start = await snap(page);
      expect(start.traps.every((t) => t !== null)).toBe(true);

      await setAll(page, start.traps as number[]);
      const trapped = await snap(page);
      expect(trapped.phase).toBe("playing");
      expect(trapped.rayComplete.slice(0, tier.rays - 1)).toEqual(
        Array(tier.rays - 1).fill(true),
      );
      expect(trapped.rayComplete[tier.rays - 1]).toBe(false);
      // Segment ışıma: son ışın hiçbir halkada yanmaz.
      expect(trapped.rayRings[tier.rays - 1]!.every((ok) => !ok)).toBe(true);

      const end = await solve(page);
      expect(end.phase).toBe("victory");
    }, 60000);
  }

  test("ipucu: halka 1 coin, eksen 2 coin", async () => {
    const context = await browser.newContext();
    contexts.push(context);
    const page = await context.newPage();
    await page.addInitScript(() => {
      localStorage.setItem("bc.profile", JSON.stringify({ coins: 5 }));
    });
    await page.goto(BASE, { waitUntil: "networkidle" });
    await page.locator(".game-card", { hasText: "DesenÇarkı" }).click();
    // Zor: 4 halka → tek halka ipucu bölümü bitirmez.
    await launch(page, "Açık", "Zor");
    expect(await coins(page)).toBe(5);

    const before = await snap(page);
    await page.locator('.game-screen__actions .game-action[title="İpucu"]').click();
    await page.getByRole("button", { name: /Halka Göster/ }).click();
    await page.waitForFunction(
      (previous) => {
        const s = (window as unknown as { __desencarki: Bridge }).__desencarki.getSnapshot();
        return s.rotations.some((r, i) => r !== previous[i]);
      },
      before.rotations,
      { timeout: 10000 },
    );
    expect(await coins(page)).toBe(4);

    await page.locator('.game-screen__actions .game-action[title="İpucu"]').click();
    await page.getByRole("button", { name: /Eksen Göster/ }).click();
    await page.waitForFunction(
      () =>
        Boolean(
          (window as unknown as { __desencarki: Bridge }).__desencarki.getSnapshot().preview,
        ),
      null,
      { timeout: 10000 },
    );
    expect(await coins(page)).toBe(2);

    // Önizleme üst şeritte görünür (lejant kaldırıldı; tek ipucu göstergesi).
    const previewStrip = page.locator("[data-desencarki-preview]");
    expect(await previewStrip.count()).toBe(1);
    expect(await previewStrip.textContent()).toContain("İpucu:");

    // İlk dönüş önizlemeyi temizler.
    await page.getByRole("button", { name: "Saat yönü" }).click();
    expect((await snap(page)).preview).toBeNull();
    expect(await previewStrip.count()).toBe(0);
  }, 60000);

  test("sürükleme: halka gerçek pointer ile döner", async () => {
    const page = await newPage();
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(String(e)));
    await launch(page, "Açık", "Kolay");
    const before = await snap(page);
    const area = await page.locator("[data-canvas-area]").boundingBox();
    expect(area).not.toBeNull();
    const layout = calculateLayout(
      { width: area!.width, height: area!.height },
      before.rings,
    );
    const r = ringRadius(layout, 0);
    const cx = area!.x + layout.cx;
    const cy = area!.y + layout.cy;

    await page.mouse.move(cx, cy - r);
    await page.mouse.down();
    for (let k = 1; k <= 3; k++) {
      const a = -Math.PI / 2 + (Math.PI / 4) * k;
      await page.mouse.move(cx + Math.cos(a) * r, cy + Math.sin(a) * r);
    }
    await page.mouse.up();

    const after = await snap(page);
    expect(after.moves).toBeGreaterThan(0);
    expect(after.rotations).not.toEqual(before.rotations);
    expect(errors).toEqual([]);
  }, 60000);

  test("360×640: zor 4 yoğun halka geçerli ve çipler altta", async () => {
    const context = await browser.newContext({ viewport: { width: 360, height: 640 } });
    contexts.push(context);
    const page = await context.newPage();
    await openHub(page);
    await launch(page, "Açık", "Zor");

    const state = await snap(page);
    expect(state.rings).toBe(4);
    expect(state.slots).toEqual([16, 24, 32, 40]);
    expect(state.shapes.every((ring, i) => ring.length === state.slots[i])).toBe(true);
    const area = await page.locator("[data-canvas-area]").boundingBox();
    expect(area).not.toBeNull();
    const layout = calculateLayout(
      { width: area!.width, height: area!.height },
      state.rings,
    );
    expect(layout.valid).toBe(true);
    expect(ringRadius(layout, 3)).toBeLessThanOrEqual(
      Math.min(area!.width, area!.height) / 2,
    );
    const chip = await page.getByRole("button", { name: "Halka 1" }).boundingBox();
    expect(chip).not.toBeNull();
    expect(chip!.y).toBeGreaterThan(area!.y + area!.height / 2);
  }, 60000);
});
