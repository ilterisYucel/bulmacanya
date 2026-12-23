/**
 * SözKilit e2e — 3 mod × 3 kademe gerçek UI + cüzdan + ipucu + kilit + sürükleme.
 *
 * Çözüm: snapshot.solution rotasyonları `setRotation` ile uygulanır (üretim garantisi).
 * Çalıştırma: DD_E2E=1 bun test apps/games/e2e/cilingir.e2e.test.ts
 */
import { afterAll, afterEach, beforeAll, describe, expect, test } from "bun:test";
import type { Browser, BrowserContext, Page } from "playwright-core";
import { BASE, launchBrowser } from "./lib";
import { calculateLayout, ringRadius } from "../src/cilingir/model/layout";

const RUN = process.env.DD_E2E === "1";

interface Snap {
  mode: string;
  tier: string;
  levelNo: number;
  phase: "playing" | "victory" | "gameover";
  length: number;
  slots: number[];
  rotations: number[];
  solution: number[];
  word: string | null;
  category: string | null;
  moves: number;
  score: number;
  lastGain: number;
  lastWord: string | null;
  timeLeft: number | null;
}
interface Bridge {
  getSnapshot(): Snap;
  setRotation(ring: number, value: number): void;
}

function intersects(
  a: { x: number; y: number; width: number; height: number },
  b: { x: number; y: number; width: number; height: number },
): boolean {
  return a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;
}

async function exitGame(page: Page): Promise<void> {
  await page.getByRole("button", { name: "Çıkış" }).first().click();
  await page.waitForFunction(
    () => !(window as unknown as { __cilingir?: unknown }).__cilingir,
    null,
    { timeout: 10000 },
  );
  await page.waitForTimeout(150);
}

const snap = (page: Page): Promise<Snap> =>
  page.evaluate(() =>
    (window as unknown as { __cilingir: Bridge }).__cilingir.getSnapshot(),
  );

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
      if (force) localStorage.setItem("bc.dev.forceLocks", "1");
    },
    { force: forceLocks },
  );
  await page.goto(BASE, { waitUntil: "networkidle" });
  await page.locator(".game-card", { hasText: "SözKilit" }).click();
}

async function launch(page: Page, modeLabel: string, tier: string): Promise<void> {
  await page
    .locator("ion-card", { hasText: modeLabel })
    .locator("ion-button[size=small]", { hasText: tier })
    .click();
  if (tier === "Uzman") {
    const devam = page.getByRole("button", { name: "Devam" });
    await devam.waitFor({ state: "visible", timeout: 8000 });
    await devam.click();
  }
  await page.waitForFunction(
    () => Boolean((window as unknown as { __cilingir?: unknown }).__cilingir),
    null,
    { timeout: 20000 },
  );
  await page.waitForFunction(
    () => (window as unknown as { __cilingir: Bridge }).__cilingir.getSnapshot().length > 0,
    null,
    { timeout: 20000 },
  );
}

async function solve(page: Page): Promise<Snap> {
  let s = await snap(page);
  for (let ring = 0; ring < s.length; ring++) {
    if (s.phase !== "playing") break;
    await page.evaluate(
      ({ ring, value }) =>
        (window as unknown as { __cilingir: Bridge }).__cilingir.setRotation(ring, value),
      { ring, value: s.solution[ring]! },
    );
    s = await snap(page);
  }
  return s;
}

async function assertStripBelowBanner(page: Page): Promise<void> {
  const strip = await page.locator("[data-cilingir-window]").boundingBox();
  const banner = await page.locator("[data-cilingir-target]").boundingBox();
  const area = await page.locator("[data-canvas-area]").boundingBox();
  const state = await snap(page);
  const layout = calculateLayout(
    { width: area!.width, height: area!.height },
    state.length,
  );
  const circleTop = area!.y + layout.cy - ringRadius(layout, state.length - 1);

  expect(strip).not.toBeNull();
  expect(banner).not.toBeNull();
  expect(strip!.width).toBeGreaterThan(strip!.height); // yatay
  expect(strip!.y).toBeGreaterThanOrEqual(banner!.y + banner!.height + 15); // en az 16px boşluk
  expect(strip!.y + strip!.height).toBeLessThan(circleTop); // halkaya değmiyor
}

describe.skipIf(!RUN)("SözKilit e2e — 3 mod × 3 kademe", () => {
  let browser: Browser;
  const contexts: BrowserContext[] = [];

  beforeAll(async () => {
    browser = await launchBrowser();
  });

  // Her testten sonra context'i kapat: biriken Pixi döngüleri sonraki testleri yavaşlatmasın.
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

  const combos: Array<{
    mode: string;
    label: string;
    tier: string;
    min: number;
    max: number;
  }> = [
    { mode: "anahtar", label: "Anahtar", tier: "Kolay", min: 3, max: 4 },
    { mode: "anahtar", label: "Anahtar", tier: "Orta", min: 4, max: 5 },
    { mode: "anahtar", label: "Anahtar", tier: "Zor", min: 5, max: 6 },
    { mode: "anahtar", label: "Anahtar", tier: "Uzman", min: 7, max: 8 },
    { mode: "bilmece", label: "Bilmece", tier: "Kolay", min: 3, max: 4 },
    { mode: "bilmece", label: "Bilmece", tier: "Orta", min: 4, max: 5 },
    { mode: "bilmece", label: "Bilmece", tier: "Zor", min: 5, max: 6 },
    { mode: "bilmece", label: "Bilmece", tier: "Uzman", min: 7, max: 8 },
    { mode: "turbo", label: "Turbo", tier: "Kolay", min: 3, max: 4 },
    { mode: "turbo", label: "Turbo", tier: "Orta", min: 4, max: 5 },
    { mode: "turbo", label: "Turbo", tier: "Zor", min: 5, max: 6 },
    { mode: "turbo", label: "Turbo", tier: "Uzman", min: 7, max: 8 },
  ];

  for (const combo of combos) {
    test(`${combo.label}/${combo.tier}: çözülür + cüzdan +1`, async () => {
      const page = await newPage();
      const before = await coins(page);
      await launch(page, combo.label, combo.tier);

      const start = await snap(page);
      expect(start.mode).toBe(combo.mode);
      expect(start.tier).toBe(combo.tier.toLowerCase());
      expect(start.length).toBeGreaterThanOrEqual(combo.min);
      expect(start.length).toBeLessThanOrEqual(combo.max);
      expect(start.slots).toHaveLength(start.length);
      expect(start.slots[0]).toBe(6);
      if (combo.mode === "bilmece") expect(start.word).toBeNull();
      else expect(start.word).toHaveLength(start.length);
      if (combo.mode === "turbo") expect(start.timeLeft).toBeGreaterThan(0);
      else expect(start.timeLeft).toBeNull();

      if (combo.tier === "Uzman") {
        const stripCount = await page.locator("[data-cilingir-window]").count();
        expect(stripCount > 0).toBe(start.length >= 7);
      }

      const end = await solve(page);
      expect(end.phase).toBe("victory");
      expect(end.lastWord).toHaveLength(start.length);
      expect(end.lastGain).toBeGreaterThan(0);
      // K9: kolay 2 bölümde 1 (ilk bölüm 0), orta 1, zor/uzman 2
      const reward = combo.tier === "Kolay" ? 0 : combo.tier === "Orta" ? 1 : 2;
      expect(await coins(page)).toBe(before + reward);
    }, 60000);
  }

  test("sürükleme: halka gerçek pointer ile döner", async () => {
    const page = await newPage();
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(String(e)));
    await launch(page, "Anahtar", "Kolay");
    const before = await snap(page);
    const area = await page.locator("[data-canvas-area]").boundingBox();
    expect(area).not.toBeNull();
    const layout = calculateLayout(
      { width: area!.width, height: area!.height },
      before.length,
    );
    const r = ringRadius(layout, 0);
    const cx = area!.x + layout.cx;
    const cy = area!.y + layout.cy;

    await page.mouse.move(cx, cy - r);
    await page.mouse.down();
    const step = (Math.PI * 2) / before.slots[0]!;
    for (let k = 1; k <= 3; k++) {
      const a = -Math.PI / 2 + step * k;
      await page.mouse.move(cx + Math.cos(a) * r, cy + Math.sin(a) * r);
    }
    await page.mouse.up();

    const after = await snap(page);
    expect(after.moves).toBeGreaterThan(0);
    expect(after.rotations).not.toEqual(before.rotations);
    expect(errors).toEqual([]);
  }, 60000);

  test("butonlar: halka seç + ⟳/⟲ döndür", async () => {
    const page = await newPage();
    await launch(page, "Anahtar", "Orta");
    const before = await snap(page);
    await page.getByRole("button", { name: "Halka 2" }).click();
    await page.getByRole("button", { name: "Saat yönü" }).click();
    const afterCw = await snap(page);
    expect(afterCw.moves).toBeGreaterThan(0);
    expect(afterCw.rotations[1]).not.toBe(before.rotations[1]);
    await page.getByRole("button", { name: "Ters yön" }).click();
    const afterCcw = await snap(page);
    expect(afterCcw.rotations[1]).toBe(before.rotations[1]);
  }, 60000);

  test("animasyon: rAF ara kare üretir; portrede çipler alt-orta", async () => {
    const context = await browser.newContext({ viewport: { width: 390, height: 760 } });
    contexts.push(context);
    const page = await context.newPage();
    await openHub(page, false);
    await launch(page, "Anahtar", "Kolay");

    await page.getByRole("button", { name: "Saat yönü" }).click();
    const samples = await page.evaluate(async () => {
      const el = document.querySelector("[data-canvas-area]");
      const out: string[] = [];
      for (let i = 0; i < 45; i++) {
        out.push(el?.getAttribute("data-anim-rot") ?? "");
        await new Promise<void>((resolve) =>
          requestAnimationFrame(() => resolve()),
        );
      }
      return out;
    });
    const animated = samples.some((sample) =>
      sample
        .split(",")
        .some((v) => {
          const n = Number(v);
          return Number.isFinite(n) && Math.abs(n - Math.round(n)) > 0.02;
        }),
    );
    expect(animated).toBe(true);

    const area = await page.locator("[data-canvas-area]").boundingBox();
    const chip = await page.getByRole("button", { name: "Halka 1" }).boundingBox();
    expect(chip).not.toBeNull();
    expect(chip!.y).toBeGreaterThan(area!.y + area!.height / 2);
  }, 60000);

  test("yatay/büyük ekran: çipler sol sütun", async () => {
    const context = await browser.newContext({ viewport: { width: 1280, height: 720 } });
    contexts.push(context);
    const page = await context.newPage();
    await openHub(page, false);
    await launch(page, "Anahtar", "Kolay");
    const chip = await page.getByRole("button", { name: "Halka 1" }).boundingBox();
    expect(chip).not.toBeNull();
    expect(chip!.x).toBeLessThan(200);
  }, 60000);

  test("Uzman uyarısı: Vazgeç oyunu başlatmaz", async () => {
    const page = await newPage();
    await page
      .locator("ion-card", { hasText: "Anahtar" })
      .locator("ion-button[size=small]", { hasText: "Uzman" })
      .click();
    const mesaj = page.getByText(/küçük ekranlarda zor okunabilir/);
    await mesaj.waitFor({ state: "visible", timeout: 8000 });
    await page.getByRole("button", { name: "Vazgeç" }).click();
    await page.waitForTimeout(300);
    expect(
      await page.evaluate(() => Boolean((window as unknown as { __cilingir?: unknown }).__cilingir)),
    ).toBe(false);
  }, 60000);

  test("360px: çipler ⟲/⟳ butonlarıyla kesişmez (4 ve 8 halka)", async () => {
    const context = await browser.newContext({ viewport: { width: 360, height: 640 } });
    contexts.push(context);
    const page = await context.newPage();
    await openHub(page, false);

    const assertNoOverlap = async () => {
      const chips = await page
        .getByRole("button", { name: "Halka 1" })
        .locator("..")
        .boundingBox();
      const cw = await page.getByRole("button", { name: "Saat yönü" }).boundingBox();
      const ccw = await page.getByRole("button", { name: "Ters yön" }).boundingBox();
      expect(chips).not.toBeNull();
      expect(intersects(chips!, cw!)).toBe(false);
      expect(intersects(chips!, ccw!)).toBe(false);
    };

    await launch(page, "Anahtar", "Kolay");
    await assertNoOverlap();
    await exitGame(page);

    let length = 0;
    for (let attempt = 0; attempt < 8 && length !== 8; attempt++) {
      await launch(page, "Anahtar", "Uzman");
      length = (await snap(page)).length;
      if (length !== 8) await exitGame(page);
    }
    expect(length).toBe(8);
    await assertNoOverlap();

    // Küçük ekran düzeni: şerit üstte (banner altı), çipler altta; X'te ortalı.
    expect(await page.locator("[data-cilingir-window]").count()).toBe(1);
    await assertStripBelowBanner(page);
    const strip = await page.locator("[data-cilingir-window]").boundingBox();
    const chips = await page
      .getByRole("button", { name: "Halka 1" })
      .locator("..")
      .boundingBox();
    expect(
      Math.abs(
        strip!.x + strip!.width / 2 - (chips!.x + chips!.width / 2),
      ),
    ).toBeLessThanOrEqual(3);
  }, 90000);

  test("712×1138: şerit banner altında, halkaya değmiyor", async () => {
    const context = await browser.newContext({ viewport: { width: 712, height: 1138 } });
    contexts.push(context);
    const page = await context.newPage();
    await openHub(page, false);

    let length = 0;
    for (let attempt = 0; attempt < 8 && length < 7; attempt++) {
      await launch(page, "Anahtar", "Uzman");
      length = (await snap(page)).length;
      if (length < 7) await exitGame(page);
    }
    expect(length).toBeGreaterThanOrEqual(7);
    await assertStripBelowBanner(page);
  }, 90000);

  test("büyük ekran: pencere şeridi hedef kutusuyla kesişmez", async () => {
    const context = await browser.newContext({ viewport: { width: 1280, height: 720 } });
    contexts.push(context);
    const page = await context.newPage();
    await openHub(page, false);

    let length = 0;
    for (let attempt = 0; attempt < 8 && length < 7; attempt++) {
      await launch(page, "Anahtar", "Uzman");
      length = (await snap(page)).length;
      if (length < 7) await exitGame(page);
    }
    expect(length).toBeGreaterThanOrEqual(7);
    expect(await page.locator("[data-cilingir-window]").count()).toBe(1);

    const strip = await page.locator("[data-cilingir-window]").boundingBox();
    const target = await page.locator("[data-cilingir-target]").boundingBox();
    expect(strip).not.toBeNull();
    expect(target).not.toBeNull();
    expect(intersects(strip!, target!)).toBe(false);
    expect(strip!.x).toBeGreaterThan(1280 / 2);
    // Sağda dikey (yukarıdan aşağı) şerit — sol seçiciyle aynı Y ekseni.
    expect(strip!.height).toBeGreaterThan(strip!.width);
    const selector = await page
      .getByRole("button", { name: "Halka 1" })
      .locator("..")
      .boundingBox();
    expect(selector).not.toBeNull();
    expect(
      Math.abs(
        strip!.y + strip!.height / 2 - (selector!.y + selector!.height / 2),
      ),
    ).toBeLessThanOrEqual(2);

    // Halkalar küçültülmedi: şerit dairenin dışında (sağ boşlukta).
    const area = await page.locator("[data-canvas-area]").boundingBox();
    const state = await snap(page);
    const layout = calculateLayout(
      { width: area!.width, height: area!.height },
      state.length,
    );
    expect(strip!.x).toBeGreaterThan(
      area!.x + layout.cx + ringRadius(layout, state.length - 1),
    );
  }, 90000);

  test("ipucu: harf 1 coin, kelime 2 coin (Bilmece)", async () => {
    const context = await browser.newContext();
    contexts.push(context);
    const page = await context.newPage();
    await page.addInitScript(() => {
      localStorage.setItem("bc.profile", JSON.stringify({ coins: 5 }));
    });
    await page.goto(BASE, { waitUntil: "networkidle" });
    await page.locator(".game-card", { hasText: "SözKilit" }).click();
    await launch(page, "Bilmece", "Orta");
    expect(await coins(page)).toBe(5);

    await page.locator('.game-screen__actions .game-action[title="İpucu"]').click();
    await page.getByRole("button", { name: /Harf Göster/ }).click();
    await page.waitForFunction(
      () => {
        const s = (window as unknown as { __cilingir: Bridge }).__cilingir.getSnapshot();
        return s.rotations.some((r, i) => r === s.solution[i]);
      },
      null,
      { timeout: 10000 },
    );
    expect(await coins(page)).toBe(4);

    await page.locator('.game-screen__actions .game-action[title="İpucu"]').click();
    await page.getByRole("button", { name: /Kelime Göster/ }).click();
    await page.waitForFunction(
      () =>
        Boolean(
          (window as unknown as { __cilingir: Bridge }).__cilingir.getSnapshot()
            .word,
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
    expect(await disabled(locked, "Anahtar", "Kolay")).toBe(false);
    expect(await disabled(locked, "Anahtar", "Orta")).toBe(true);
    expect(await disabled(locked, "Anahtar", "Zor")).toBe(true);
    expect(await disabled(locked, "Anahtar", "Uzman")).toBe(true);

    const dev = await newPage(false);
    expect(await disabled(dev, "Anahtar", "Orta")).toBe(false);
    expect(await disabled(dev, "Anahtar", "Zor")).toBe(false);
    expect(await disabled(dev, "Anahtar", "Uzman")).toBe(false);
  }, 60000);
});
