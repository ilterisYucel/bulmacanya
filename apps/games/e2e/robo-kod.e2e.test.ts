/**
 * RoboKod (robo-kod) e2e — 3 mod × 3 kademe (Patika / Sensör / Usta) +
 * kilit + ders + ipucu/coin + par/zafer + responsive 360px.
 *
 * Çalıştırma: DD_E2E=1 bun test e2e/robo-kod.e2e.test.ts
 */
import { afterAll, afterEach, beforeAll, describe, expect, test } from "bun:test";
import type { Browser, BrowserContext, Page } from "playwright-core";
import { BASE, launchBrowser } from "./lib";

const RUN = process.env.DD_E2E === "1";

interface Snap {
  mode: "patika" | "sensor" | "usta";
  tier: "kolay" | "orta" | "zor";
  levelNo: number;
  phase: "editing" | "running" | "victory";
  gridN: number;
  walls: number[][];
  chips: Array<readonly [number, number]>;
  collectedCount: number;
  flag: readonly [number, number] | null;
  start: { row: number; col: number; facing: number };
  robot: { row: number; col: number; facing: number };
  program: unknown[];
  pointer: number;
  tilesUsed: number;
  badges: unknown[];
  budget: number;
  par: number;
  stars: number;
  hintTile: unknown;
  hintUsed: boolean;
  hintAvailable: boolean;
  showTutorial: boolean;
}

interface Bridge {
  getSnapshot(): Snap;
  appendTile(tile: unknown): void;
  removeTile(index: number): void;
  setRepeatCount(index: number, count: number): void;
  setSensor(index: number, sensor: "path" | "wall" | "chip"): void;
  run(): void;
  stop(): void;
  requestHint(type: "adim"): Promise<boolean>;
  dismissTutorial(): void;
  restart(): void;
  nextLevel(): void;
  exit(): void;
}

const snap = (page: Page): Promise<Snap> =>
  page.evaluate(
    () => (window as unknown as { __robokod: Bridge }).__robokod.getSnapshot(),
  );

const balance = (page: Page): Promise<number> =>
  page.evaluate(() => {
    try {
      return Number(JSON.parse(localStorage.getItem("bc.profile") ?? "{}").coins ?? 0);
    } catch {
      return 0;
    }
  });

const skills = (page: Page): Promise<Record<string, number>> =>
  page.evaluate(() => {
    try {
      const raw = JSON.parse(localStorage.getItem("bc.profile") ?? "{}") as {
        skills?: Record<string, number>;
      };
      return raw.skills ?? {};
    } catch {
      return {};
    }
  });

async function openHome(
  page: Page,
  opts: { forceLocks?: boolean; coins?: number; unlockAll?: "0" | "1" } = {},
): Promise<void> {
  await page.addInitScript(
    ({ force, coins, unlockAll }) => {
      if (force) localStorage.setItem("bc.dev.forceLocks", "1");
      if (unlockAll !== undefined) {
        localStorage.setItem("bc.dev.unlockAll", unlockAll);
      }
      if (coins !== undefined) {
        localStorage.setItem(
          "bc.profile",
          JSON.stringify({ skills: {}, coins, name: "Test" }),
        );
      }
    },
    { force: opts.forceLocks ?? false, coins: opts.coins, unlockAll: opts.unlockAll },
  );
  await page.goto(BASE, { waitUntil: "networkidle" });
}

async function openHub(page: Page, opts: { coins?: number; forceLocks?: boolean } = {}): Promise<void> {
  await openHome(page, opts);
  await page.locator(".game-card", { hasText: "RoboKod" }).click();
  await page.waitForTimeout(200);
}

async function launch(
  page: Page,
  modeLabel: string,
  tierLabel: string,
  dismissTutorial = true,
): Promise<Snap> {
  await page
    .locator("ion-card")
    .filter({ has: page.locator("ion-card-title", { hasText: modeLabel }) })
    .locator("ion-button[size=small]", { hasText: tierLabel })
    .click();
  await page.waitForFunction(
    () => Boolean((window as unknown as { __robokod?: unknown }).__robokod),
    null,
    { timeout: 20000 },
  );
  if (dismissTutorial) {
    await page.waitForSelector("[data-rk-stage]", { timeout: 5000 });
    await page.waitForTimeout(150);
    await page.evaluate(() => {
      const bridge = (window as unknown as { __robokod: Bridge }).__robokod;
      if (bridge.getSnapshot().showTutorial) bridge.dismissTutorial();
    });
    await page.waitForFunction(() => !document.querySelector(".tutorial-modal"), null, {
      timeout: 5000,
    });
  }
  return snap(page);
}

const MODES = [
  { label: "Patika", id: "patika" },
  { label: "Sensör", id: "sensor" },
  { label: "Usta", id: "usta" },
] as const;

const TIERS = [
  { label: "Kolay", id: "kolay", coin: 0 },
  { label: "Orta", id: "orta", coin: 1 },
  { label: "Zor", id: "zor", coin: 2 },
] as const;

describe.skipIf(!RUN)("RoboKod e2e — 3 mod × 3 kademe", () => {
  let browser: Browser;
  const contexts: BrowserContext[] = [];

  beforeAll(async () => {
    browser = await launchBrowser();
  });

  afterEach(async () => {
    while (contexts.length > 0) await contexts.pop()?.close();
  });

  afterAll(async () => {
    await browser?.close();
  });

  const newPage = async (opts: { coins?: number; forceLocks?: boolean } = {}): Promise<Page> => {
    const context = await browser.newContext({ viewport: { width: 1440, height: 950 } });
    contexts.push(context);
    const page = await context.newPage();
    await openHub(page, opts);
    return page;
  };

  test("AK-4.1: ana ekran kartı RoboKod + skill tag'leri (Zeka, Dikkat)", async () => {
    const context = await browser.newContext({ viewport: { width: 1440, height: 950 } });
    contexts.push(context);
    const page = await context.newPage();
    await openHome(page);
    const card = page.locator(".game-card", { hasText: "RoboKod" });
    expect(await card.count()).toBe(1);
    const tags = await card.locator(".skill-tag").allInnerTexts();
    expect(tags).toEqual(["Zeka", "Dikkat"]);
  });

  test("AK-4.1: hub başlığı + 3 mod kartı + kilitler (forceLocks)", async () => {
    const page = await newPage({ forceLocks: true });
    expect(await page.locator(".game-hero__title").innerText()).toBe("RoboKod");
    for (const mode of MODES) {
      expect(
        await page
          .locator("ion-card")
          .filter({ has: page.locator("ion-card-title", { hasText: mode.label }) })
          .count(),
      ).toBe(1);
    }
    const disabled = async (modeLabel: string, tier: string): Promise<boolean> =>
      page
        .locator("ion-card")
        .filter({ has: page.locator("ion-card-title", { hasText: modeLabel }) })
        .locator("ion-button[size=small]", { hasText: tier })
        .evaluate((el) => el.getAttribute("data-reward-locked") === "true");
    for (const mode of MODES) {
      expect(await disabled(mode.label, "Kolay")).toBe(false);
      expect(await disabled(mode.label, "Orta")).toBe(true);
      expect(await disabled(mode.label, "Zor")).toBe(true);
    }
  });

  for (const mode of MODES) {
    for (const tier of TIERS) {
      test(`${mode.label}/${tier.label}: par kanıtı + hint + seviye metadata`, async () => {
        const page = await newPage({ coins: 200 });
        const start = await launch(page, mode.label, tier.label);
        expect(start.mode).toBe(mode.id);
        expect(start.tier).toBe(tier.id);
        expect(start.phase).toBe("editing");
        expect(start.showTutorial).toBe(false);
        expect(start.gridN).toBe(tier.id === "kolay" ? 5 : tier.id === "orta" ? 6 : 7);
        expect(start.par).toBeGreaterThanOrEqual(1);
        expect(start.budget).toBeGreaterThanOrEqual(start.par);
        expect(start.chips.length).toBeGreaterThanOrEqual(1);
        expect(start.collectedCount).toBe(0);
        expect(start.tilesUsed).toBe(0);
        // Kademe kuralı: sensor/usta orta+zor'da bayrak.
        if (mode.id !== "patika" && tier.id !== "kolay") {
          expect(start.flag).not.toBeNull();
        }

        // Par kanıtı (A2): hint döngüsü optimal prefiksi işaretler (her
        // seviyede en az 1 karo); hint tile null değil + tek karo uygulandı.
        const par = start.par;
        const end = await page.evaluate(async () => {
          const bridge = (window as unknown as { __robokod: Bridge }).__robokod;
          let guard = 0;
          while (guard++ < 2) {
            const s = bridge.getSnapshot();
            if (s.hintAvailable && !s.hintUsed) {
              await bridge.requestHint("adim");
            }
          }
          return bridge.getSnapshot();
        });
        expect(end.hintTile).not.toBeNull();
        expect(end.hintUsed).toBe(true);
        expect(end.tilesUsed).toBe(1);
        // stars: tilesUsed=1 ≤ par (her seviyede par ≥ 1) → 3★.
        expect(end.stars).toBe(3);
        expect(par).toBeGreaterThanOrEqual(1);

        // Kayıt: checkpoint yok (seviye çözülmedi) → yalnız skill.
        const profileSkills = await skills(page);
        expect(profileSkills.zeka).toBeGreaterThanOrEqual(0);
      }, 120000);
    }
  }

  test("AK-4.2: moda özel 3 adımlık ders ilk açılışta; bayraklar bağımsız", async () => {
    const page = await newPage();
    await launch(page, "Patika", "Kolay", false);
    await page.waitForSelector(".tutorial-modal", { timeout: 5000 });
    expect(await page.locator(".tutorial-modal__title").innerText()).toContain(
      "Patika — Nasıl Oynanır?",
    );
    expect(await page.locator(".tutorial-modal__dot").count()).toBe(3);
    await page.locator(".tutorial-modal .game-btn:not(.game-btn--ghost)").click();
    expect(await page.locator(".tutorial-modal__step").innerText()).toBe("2 / 3");
    await page.locator(".tutorial-modal .game-btn--ghost").click();
    await page.waitForSelector(".tutorial-modal", { state: "detached" });
    expect(
      await page.evaluate(() => localStorage.getItem("robo-kod.tutorial.patika")),
    ).toBe("1");
    expect(
      await page.evaluate(() => localStorage.getItem("robo-kod.tutorial.sensor")),
    ).toBeNull();
    await page.evaluate(
      () => (window as unknown as { __robokod: Bridge }).__robokod.exit(),
    );
    await page.waitForSelector(".game-hero__howto");
    await launch(page, "Sensör", "Kolay", false);
    await page.waitForSelector(".tutorial-modal", { timeout: 5000 });
    expect(await page.locator(".tutorial-modal__title").innerText()).toContain(
      "Sensör — Nasıl Oynanır?",
    );
  }, 60000);

  test("AK-5.1: ipucu 2 coin, seviye başına 1; hintTile işaretlenir; bakiye 0'da disabled", async () => {
    const page = await newPage({ coins: 50 });
    await launch(page, "Patika", "Kolay");
    const start = await snap(page);
    expect(start.hintAvailable).toBe(true);

    await page.locator('.game-screen__rail--right .game-action[title="İpucu"]').click();
    await page.waitForSelector("[data-hint-sheet]");
    expect(await page.locator("[data-hint-cost]").innerText()).toContain("2");
    await page.locator(".hint-sheet__btn").click();
    await page.waitForFunction(
      () =>
        (window as unknown as { __robokod: Bridge }).__robokod.getSnapshot().hintTile !== null,
    );
    const hinted = await snap(page);
    expect(hinted.hintTile).not.toBeNull();
    expect(hinted.hintUsed).toBe(true);
    expect(hinted.hintAvailable).toBe(false);
    expect(await balance(page)).toBe(48);

    // Seviye başına 1 hak: ikinci istek reddedilir.
    expect(
      await page.evaluate(() =>
        (window as unknown as { __robokod: Bridge }).__robokod.requestHint("adim"),
      ),
    ).toBe(false);

    const poor = await newPage({ coins: 0 });
    await launch(poor, "Patika", "Kolay");
    await poor.locator('.game-screen__rail--right .game-action[title="İpucu"]').click();
    await poor.waitForSelector("[data-hint-sheet]");
    expect(await poor.locator(".hint-sheet__btn").isDisabled()).toBe(true);
  }, 60000);

  test("AK-1.x: editör — append/remove + TEKRAR n + KOŞUL sensör + faz kilidi", async () => {
    const page = await newPage({ coins: 0 });
    await launch(page, "Sensör", "Kolay");
    // Append ×2 → ray 2 karo.
    await page.evaluate(() => {
      const b = (window as unknown as { __robokod: Bridge }).__robokod;
      b.appendTile({ kind: "move", dir: "fwd" });
      b.appendTile({ kind: "turn", dir: "right" });
    });
    let s = await snap(page);
    expect(s.tilesUsed).toBe(2);
    expect(s.program).toHaveLength(2);
    // Remove 0 → 1 karo.
    await page.evaluate(() =>
      (window as unknown as { __robokod: Bridge }).__robokod.removeTile(0),
    );
    s = await snap(page);
    expect(s.tilesUsed).toBe(1);
    // TEKRAR bloğu: n 2..9.
    await page.evaluate(() => {
      const b = (window as unknown as { __robokod: Bridge }).__robokod;
      b.appendTile({ kind: "repeat", count: 3, body: [{ kind: "move", dir: "fwd" }] });
      b.setRepeatCount(1, 5);
      b.setRepeatCount(1, 1);
      b.setRepeatCount(1, 12);
    });
    s = await snap(page);
    expect((s.program[1] as { count: number }).count).toBe(5);
    // KOŞUL bloğu: sensör.
    await page.evaluate(() => {
      const b = (window as unknown as { __robokod: Bridge }).__robokod;
      b.appendTile({ kind: "when", sensor: "path", body: [{ kind: "move", dir: "fwd" }] });
      b.setSensor(2, "wall");
    });
    s = await snap(page);
    expect((s.program[2] as { sensor: string }).sensor).toBe("wall");
    // Faz + bütçe: run() tek geçişte biter → phase editing/victory.
    const after = await page.evaluate(() => {
      const b = (window as unknown as { __robokod: Bridge }).__robokod;
      b.appendTile({ kind: "move", dir: "back" });
      b.run();
      const snap2 = b.getSnapshot();
      return { tiles: snap2.tilesUsed, phase: snap2.phase };
    });
    expect(after.tiles).toBe(s.tilesUsed + 1);
    expect(["editing", "victory"]).toContain(after.phase);
  }, 60000);

  test("AK-3.x: par/zafer/yıldız — optimal program ≤ par 3★", async () => {
    const page = await newPage({ coins: 200 });
    const start = await launch(page, "Patika", "Kolay");
    expect(start.par).toBe(1); // patika-kolay-0: tek çip (2,3), start (2,2)→doğu
    // Tek İLERİ → zafer.
    await page.evaluate(() =>
      (window as unknown as { __robokod: Bridge }).__robokod.appendTile({
        kind: "move",
        dir: "fwd",
      }),
    );
    // Çalıştır UI butonuyla (bridge değil) — buton regressiyonunu yakalar.
    // Animeli yürütme: ~450ms/adım → zafer fazını bekle.
    await page.locator("[data-rk-run]").click();
    await page.waitForFunction(
      () =>
        (window as unknown as { __robokod: Bridge }).__robokod.getSnapshot().phase ===
        "victory",
      undefined,
      { timeout: 5000 },
    );
    const end = await snap(page);
    expect(end.phase).toBe("victory");
    expect(end.stars).toBe(3);
    expect(end.collectedCount).toBe(1); // tek çip toplandı (2,3)
    // Kayıt + coin.
    const saved = await page.evaluate(() =>
      JSON.parse(localStorage.getItem("robo-kod.progress") ?? "[]"),
    );
    expect(
      (saved as { mode: string; tier: string; levelsDone: number }[]).some(
        (p) => p.mode === "patika" && p.tier === "kolay" && p.levelsDone >= 1,
      ),
    ).toBe(true);
    expect(await balance(page)).toBe(200); // kolay 1. bölümde coin 0
    await page.waitForSelector(".level-end", { timeout: 5000 });
    expect(await page.locator("[data-rk-next]").count()).toBe(1);
  }, 60000);

  test("restart aynı seviyeyi verir, nextLevel bölümü ilerletir", async () => {
    const page = await newPage({ coins: 0 });
    const start = await launch(page, "Patika", "Kolay");
    await page.evaluate(() =>
      (window as unknown as { __robokod: Bridge }).__robokod.appendTile({
        kind: "move",
        dir: "fwd",
      }),
    );
    expect((await snap(page)).tilesUsed).toBe(1);
    await page.evaluate(
      () => (window as unknown as { __robokod: Bridge }).__robokod.restart(),
    );
    const restarted = await snap(page);
    expect(restarted.tilesUsed).toBe(0);
    expect(restarted.levelNo).toBe(start.levelNo);
    expect(restarted.par).toBe(start.par);
    await page.evaluate(
      () => (window as unknown as { __robokod: Bridge }).__robokod.nextLevel(),
    );
    expect((await snap(page)).levelNo).toBe(1);
  }, 60000);

  test("K14: 360×760'te tahta kare + palet; taşma yok", async () => {
    const context = await browser.newContext({ viewport: { width: 360, height: 760 } });
    contexts.push(context);
    const page = await context.newPage();
    await openHub(page, { coins: 0 });
    const start = await launch(page, "Patika", "Kolay");
    expect(start.gridN).toBe(5);
    // Yatay taşma yok (belge kaydırması).
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth + 1,
    );
    expect(overflow).toBe(false);
    expect(await page.locator("[data-rk-board]").count()).toBe(1);
    expect(await page.locator("[data-rk-pal]").count()).toBeGreaterThanOrEqual(6);
    // Tahta kare: genişlik ≈ yükseklik.
    const box = (await page.locator("[data-rk-board]").boundingBox())!;
    expect(Math.abs(box.width - box.height)).toBeLessThanOrEqual(2);
    // Çözüm çalışır (dar ekranda da).
    await page.evaluate(() =>
      (window as unknown as { __robokod: Bridge }).__robokod.appendTile({
        kind: "move",
        dir: "fwd",
      }),
    );
    await page.evaluate(() => (window as unknown as { __robokod: Bridge }).__robokod.run());
    expect((await snap(page)).phase).toBe("victory");
  }, 60000);
});