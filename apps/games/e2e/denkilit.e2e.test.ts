/**
 * Denkilit e2e — 3 mod × 3 kademe + kilit + ders + ipucu/coin + sürükleme (K28).
 *
 * Çalıştırma: DD_E2E=1 bun test apps/games/e2e/denkilit.e2e.test.ts
 */
import { afterAll, afterEach, beforeAll, describe, expect, test } from "bun:test";
import type { Browser, BrowserContext, Page } from "playwright-core";
import { BASE, launchBrowser } from "./lib";

const RUN = process.env.DD_E2E === "1";

interface Snap {
  mode: "denklem" | "cark" | "isin";
  tier: "kolay" | "orta" | "zor";
  levelNo: number;
  phase: "playing" | "victory";
  rings: number;
  slots: number[];
  cells: ({ kind: "number"; value: number } | { kind: "op"; op: "+" | "-" })[][];
  rotations: number[];
  ops: ("+" | "-")[];
  readers: { kind: string; dir: string; op: string; target: number }[];
  values: number[];
  matched: boolean[];
  moves: number;
  score: number;
  lastGain: number;
  hintAvailable: boolean;
  solution: number[];
  solutionOps: ("+" | "-")[];
  showTutorial: boolean;
}

interface Bridge {
  getSnapshot(): Snap;
  setRotation(ring: number, value: number): void;
  rotate(ring: number, delta: number): void;
  toggleOp(index: number): void;
  requestHint(type: "ipucu"): Promise<boolean>;
  dismissTutorial(): void;
  restart(): void;
  nextLevel(): void;
  exit(): void;
}

const snap = (page: Page): Promise<Snap> =>
  page.evaluate(() =>
    (window as unknown as { __denkilit: Bridge }).__denkilit.getSnapshot(),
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

async function openHub(
  page: Page,
  opts: { forceLocks?: boolean; coins?: number } = {},
): Promise<void> {
  await page.addInitScript(
    ({ force, coins }) => {
      if (force) localStorage.setItem("bc.dev.forceLocks", "1");
      if (coins !== undefined) {
        localStorage.setItem(
          "bc.profile",
          JSON.stringify({ skills: {}, coins, name: "Test" }),
        );
      }
    },
    { force: opts.forceLocks ?? false, coins: opts.coins },
  );
  await page.goto(BASE, { waitUntil: "networkidle" });
  await page.locator(".game-card", { hasText: "Denkilit" }).click();
  await page.waitForTimeout(200);
}

async function launch(
  page: Page,
  modeLabel: string,
  tierLabel: string,
  dismissTutorial = true,
): Promise<Snap> {
  await page
    .locator("ion-card", { hasText: modeLabel })
    .locator("ion-button[size=small]", { hasText: tierLabel })
    .click();
  await page.waitForFunction(
    () => Boolean((window as unknown as { __denkilit?: unknown }).__denkilit),
    null,
    { timeout: 20000 },
  );
  await page.waitForFunction(
    () => (window as unknown as { __denkilit: Bridge }).__denkilit.getSnapshot().rings > 0,
    null,
    { timeout: 20000 },
  );
  if (dismissTutorial) {
    await page.evaluate(() => {
      const bridge = (window as unknown as { __denkilit: Bridge }).__denkilit;
      if (bridge.getSnapshot().showTutorial) bridge.dismissTutorial();
    });
  }
  return snap(page);
}

async function setRotation(page: Page, ring: number, value: number): Promise<void> {
  await page.evaluate(
    ({ ring, value }) =>
      (window as unknown as { __denkilit: Bridge }).__denkilit.setRotation(ring, value),
    { ring, value },
  );
}

async function toggleOp(page: Page, index: number): Promise<void> {
  await page.evaluate(
    (index) =>
      (window as unknown as { __denkilit: Bridge }).__denkilit.toggleOp(index),
    index,
  );
}

async function solve(page: Page): Promise<Snap> {
  const s = await snap(page);
  for (let ring = 0; ring < s.rings; ring++) {
    if (s.rotations[ring] !== s.solution[ring]) {
      await setRotation(page, ring, s.solution[ring]!);
    }
  }
  for (let i = 0; i < s.ops.length; i++) {
    if (s.ops[i] !== s.solutionOps[i]) await toggleOp(page, i);
  }
  return snap(page);
}

const MODES = [
  { label: "Denklem Kadranı", id: "denklem" },
  { label: "Çark Denklemi", id: "cark" },
  { label: "İşaret Işınları", id: "isin" },
] as const;

const TIERS = [
  { label: "Kolay", id: "kolay", coin: 0 },
  { label: "Orta", id: "orta", coin: 1 },
  { label: "Zor", id: "zor", coin: 2 },
] as const;

describe.skipIf(!RUN)("Denkilit e2e — 3 mod × 3 kademe (K28)", () => {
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

  const newPage = async (opts: { forceLocks?: boolean; coins?: number } = {}): Promise<Page> => {
    const context = await browser.newContext({ viewport: { width: 1440, height: 950 } });
    contexts.push(context);
    const page = await context.newPage();
    await openHub(page, opts);
    return page;
  };

  test("AK-4.3: ana ekran kartı Denkilit + skill tag'leri (Hesaplama, Dikkat)", async () => {
    const context = await browser.newContext({ viewport: { width: 1440, height: 950 } });
    contexts.push(context);
    const page = await context.newPage();
    await page.addInitScript(() => {
      localStorage.setItem("bc.dev.forceLocks", "1");
    });
    await page.goto(BASE, { waitUntil: "networkidle" });
    const card = page.locator(".game-card", { hasText: "Denkilit" });
    expect(await card.count()).toBe(1);
    const tags = await card.locator(".skill-tag").allInnerTexts();
    expect(tags).toEqual(["Hesaplama", "Dikkat"]);
  });

  test("AK-4.1: hub başlığı + 3 mod + kilit zinciri (forceLocks)", async () => {
    const page = await newPage({ forceLocks: true });
    expect(await page.locator(".game-hero__title").innerText()).toBe("Denkilit");
    for (const mode of MODES) {
      expect(await page.locator("ion-card", { hasText: mode.label }).count()).toBe(1);
    }
    expect(await page.locator("ion-card", { hasText: "Çift Pencere" }).count()).toBe(0);
    const disabled = async (modeLabel: string, tier: string): Promise<boolean> =>
      page
        .locator("ion-card")
        .filter({ has: page.locator("ion-card-title", { hasText: modeLabel }) })
        .locator("ion-button[size=small]", { hasText: tier })
        .evaluate((el) => el.hasAttribute("disabled"));
    for (const mode of MODES) {
      expect(await disabled(mode.label, "Kolay")).toBe(false);
      expect(await disabled(mode.label, "Orta")).toBe(true);
      expect(await disabled(mode.label, "Zor")).toBe(true);
    }
  });

  for (const mode of MODES) {
    for (const tier of TIERS) {
      test(`${mode.label}/${tier.label}: çözüm → zafer + coin + skill + kayıt`, async () => {
        const page = await newPage({ coins: 200 });
        const start = await launch(page, mode.label, tier.label);
        expect(start.mode).toBe(mode.id);
        expect(start.tier).toBe(tier.id);
        expect(start.phase).toBe("playing");
        expect(start.showTutorial).toBe(false);
        expect(start.readers.every((r) => r.target > 0)).toBe(true);

        if (mode.id === "denklem") {
          const rings = tier.id === "kolay" ? 3 : tier.id === "orta" ? 4 : 5;
          expect(start.rings).toBe(rings);
          expect(start.readers).toHaveLength(1);
          expect(start.cells.every((ring) => ring.every((c) => c.kind === "number"))).toBe(true);
          expect(start.ops).toHaveLength(rings - 1);
        } else if (mode.id === "cark") {
          const rings = tier.id === "kolay" ? 5 : 7;
          expect(start.rings).toBe(rings);
          expect(start.readers).toHaveLength(1);
          expect(start.cells[0]!.every((c) => c.kind === "number")).toBe(true);
          expect(start.cells[1]!.every((c) => c.kind === "op")).toBe(true);
          expect(start.ops).toHaveLength(0);
        } else {
          const rings = tier.id === "zor" ? 4 : 3;
          expect(start.rings).toBe(rings);
          expect(start.readers).toHaveLength(tier.id === "kolay" ? 2 : tier.id === "orta" ? 3 : 4);
          expect(start.slots).toEqual(tier.id === "zor" ? [8, 12, 16, 20] : [8, 12, 16]);
        }

        const end = await solve(page);
        expect(end.phase).toBe("victory");
        expect(end.matched.every(Boolean)).toBe(true);
        expect(end.score).toBeGreaterThan(0);

        const saved = await page.evaluate(() =>
          JSON.parse(localStorage.getItem("denkilit.progress") ?? "[]"),
        );
        expect(
          (saved as { mode: string; tier: string; levelsDone: number }[]).some(
            (p) => p.mode === mode.id && p.tier === tier.id && p.levelsDone >= 1,
          ),
        ).toBe(true);
        expect(await balance(page)).toBe(200 + tier.coin);
        const profileSkills = await skills(page);
        expect(profileSkills.hesaplama).toBeGreaterThanOrEqual(1);
        expect(profileSkills.dikkat).toBeGreaterThanOrEqual(1);

        await page.waitForSelector(".level-end", { timeout: 5000 });
        expect(await page.locator("[data-denkilit-next]").count()).toBe(1);
      }, 120000);
    }
  }

  test("AK-4.2: moda özel 2 adımlık ders ilk açılışta; 'Nasıl Oynanır?' tekrar açar", async () => {
    const page = await newPage();
    await launch(page, "Denklem Kadranı", "Kolay", false);
    await page.waitForSelector(".tutorial-modal", { timeout: 5000 });
    expect(await page.locator(".tutorial-modal__title").innerText()).toContain(
      "Denklem Kadranı — Nasıl Oynanır?",
    );
    expect(await page.locator(".tutorial-modal__dot").count()).toBe(2);
    expect(await page.locator(".tutorial-modal__step").innerText()).toBe("1 / 2");
    await page.locator(".tutorial-modal .game-btn:not(.game-btn--ghost)").click();
    expect(await page.locator(".tutorial-modal__step").innerText()).toBe("2 / 2");
    await page.locator(".tutorial-modal .game-btn--ghost").click();
    await page.waitForSelector(".tutorial-modal", { state: "detached" });
    expect(await page.evaluate(() => localStorage.getItem("denkilit.tutorial.denklem"))).toBe("1");
    expect(await page.evaluate(() => localStorage.getItem("denkilit.tutorial.cark"))).toBeNull();
    expect((await snap(page)).showTutorial).toBe(false);

    await page.evaluate(() => (window as unknown as { __denkilit: Bridge }).__denkilit.exit());
    await page.waitForSelector(".game-hero__howto");
    await page.locator(".game-hero__howto").click();
    await page.waitForSelector(".tutorial-modal", { timeout: 10000 });
    await page.evaluate(() =>
      (window as unknown as { __denkilit: Bridge }).__denkilit.dismissTutorial(),
    );
    await page.evaluate(() => (window as unknown as { __denkilit: Bridge }).__denkilit.exit());
    await page.waitForSelector(".game-hero__howto");

    await launch(page, "Çark Denklemi", "Kolay", false);
    await page.waitForSelector(".tutorial-modal", { timeout: 5000 });
    expect(await page.locator(".tutorial-modal__title").innerText()).toContain(
      "Çark Denklemi — Nasıl Oynanır?",
    );
    expect(await page.locator(".tutorial-modal__dot").count()).toBe(2);
  }, 60000);

  test("AK-3.1/3.2: ipucu 1 coin düşürür, bir yanlış kadranı çözer; bakiye 0'da disabled", async () => {
    const page = await newPage({ coins: 50 });
    const start = await launch(page, "Denklem Kadranı", "Kolay");
    expect(start.hintAvailable).toBe(true);
    const wrongRing = start.rotations.findIndex((rot, r) => rot !== start.solution[r]);
    expect(wrongRing).toBeGreaterThanOrEqual(0);

    await page.locator('.game-screen__rail--right .game-action[title="İpucu"]').click();
    await page.waitForSelector("[data-hint-sheet]");
    const hintBtn = page.locator(".hint-sheet__btn");
    expect(await hintBtn.isDisabled()).toBe(false);
    expect(await page.locator("[data-hint-cost]").innerText()).toContain("1");
    await hintBtn.click();
    await page.waitForFunction(
      (ring) =>
        (window as unknown as { __denkilit: Bridge }).__denkilit.getSnapshot().rotations[ring] ===
        (window as unknown as { __denkilit: Bridge }).__denkilit.getSnapshot().solution[ring],
      wrongRing,
    );
    const hinted = await snap(page);
    expect(hinted.rotations[wrongRing]).toBe(hinted.solution[wrongRing]);
    expect(hinted.moves).toBe(1);
    expect(await balance(page)).toBe(49);

    const poor = await newPage({ coins: 0 });
    await launch(poor, "Denklem Kadranı", "Kolay");
    await poor.locator('.game-screen__rail--right .game-action[title="İpucu"]').click();
    await poor.waitForSelector("[data-hint-sheet]");
    expect(await poor.locator(".hint-sheet__btn").isDisabled()).toBe(true);
    expect(await poor.evaluate(() =>
      (window as unknown as { __denkilit: Bridge }).__denkilit.requestHint("ipucu"),
    )).toBe(false);
  }, 60000);

  test("AK-28.4: denklem işaret butonları — Kolay'da sabit, Orta'da + ↔ −", async () => {
    const easy = await newPage({ coins: 0 });
    const easySnap = await launch(easy, "Denklem Kadranı", "Kolay");
    expect(easySnap.ops.every((o) => o === "+")).toBe(true);
    const easyOps = easy.locator(".denk-opbtn");
    expect(await easyOps.count()).toBe(easySnap.rings - 1);
    expect(await easyOps.first().isDisabled()).toBe(true);

    const mid = await newPage({ coins: 0 });
    const midSnap = await launch(mid, "Denklem Kadranı", "Orta");
    const firstOp = mid.locator(".denk-opbtn").first();
    expect(await firstOp.isDisabled()).toBe(false);
    const before = midSnap.ops[0];
    await firstOp.click();
    const after = await snap(mid);
    expect(after.ops[0]).not.toBe(before);
    expect(after.moves).toBe(1);
  }, 60000);

  test("AK-2.6: Yeniden yeni tohum, Sonraki levelNo+1", async () => {
    const page = await newPage({ coins: 0 });
    const start = await launch(page, "Çark Denklemi", "Kolay");
    await setRotation(page, 0, (start.rotations[0]! + 1) % start.slots[0]!);
    expect((await snap(page)).moves).toBe(1);

    await page.evaluate(() => (window as unknown as { __denkilit: Bridge }).__denkilit.restart());
    const restarted = await snap(page);
    expect(restarted.phase).toBe("playing");
    expect(restarted.moves).toBe(0);
    expect(restarted.cells).not.toEqual(start.cells);

    await page.evaluate(() => (window as unknown as { __denkilit: Bridge }).__denkilit.nextLevel());
    const next = await snap(page);
    expect(next.levelNo).toBe(1);
    expect(next.phase).toBe("playing");
    expect(next.moves).toBe(0);
  }, 60000);

  test("sürükleme kadranı döndürür (hamle artar)", async () => {
    const page = await newPage({ coins: 0 });
    const start = await launch(page, "Denklem Kadranı", "Kolay");
    const surface = await page.locator(".denk-surface").boundingBox();
    const chip = await page.locator('[data-denk-ring="0"]').first().boundingBox();
    expect(surface).not.toBeNull();
    expect(chip).not.toBeNull();
    const cx = surface!.x + surface!.width / 2;
    const cy = surface!.y + surface!.height / 2;
    const sx = chip!.x + chip!.width / 2;
    const sy = chip!.y + chip!.height / 2;
    // Merkez etrafında +40° sürükle (6 yuvada ~1 adım).
    const rad = 0.7;
    const ex = cx + (sx - cx) * Math.cos(rad) - (sy - cy) * Math.sin(rad);
    const ey = cy + (sx - cx) * Math.sin(rad) + (sy - cy) * Math.cos(rad);
    await page.mouse.move(sx, sy);
    await page.mouse.down();
    for (let i = 1; i <= 8; i++) {
      await page.mouse.move(sx + ((ex - sx) * i) / 8, sy + ((ey - sy) * i) / 8);
    }
    await page.mouse.up();
    const after = await snap(page);
    expect(after.moves).toBeGreaterThanOrEqual(1);
    expect(after.rotations[0]).not.toBe(start.rotations[0]);
  }, 60000);

  test("K29: halka→terim renk eşlemesi (denklem/cark) + isin ışın rengi = işaret rengi", async () => {
    const page = await newPage({ coins: 0 });
    const start = await launch(page, "Denklem Kadranı", "Orta");
    const map = await page.evaluate(() =>
      [...document.querySelectorAll<HTMLElement>('[data-denk-read="true"]')].map((chip) => ({
        ring: Number(chip.dataset.denkRing),
        term: Number(chip.dataset.denkTerm),
        color: chip.style.getPropertyValue("--term-color").trim(),
        value: Number(chip.dataset.value),
      })),
    );
    expect(map.length).toBe(start.rings);
    for (const item of map) {
      const termEl = page.locator(`[data-denk-num="${item.ring}"]`);
      expect(await termEl.getAttribute("data-denk-term")).toBe(String(item.term));
      expect(
        await termEl.evaluate((el) =>
          (el as HTMLElement).style.getPropertyValue("--term-color").trim(),
        ),
      ).toBe(item.color);
      expect(item.color).not.toBe("");
      expect(await termEl.innerText()).toBe(String(item.value));
    }
    // Döndürünce okunan çip yeni yuvaya geçer, ifade terimi de yeni değeri gösterir.
    await setRotation(page, 0, (start.rotations[0]! + 1) % start.slots[0]!);
    const rotated = await page.evaluate(() => {
      const chip = document.querySelector<HTMLElement>('[data-denk-ring="0"][data-denk-read="true"]');
      const term = document.querySelector<HTMLElement>('[data-denk-num="0"]');
      return { chipValue: chip?.dataset.value, termText: term?.innerText };
    });
    expect(rotated.chipValue).toBe(rotated.termText);
    await page.evaluate(
      () => (window as unknown as { __denkilit: Bridge }).__denkilit.exit(),
    );
    await page.waitForSelector(".game-hero__howto");

    // cark: yalnız sayı halkalarının okunan çipi işaretlenir (op halkaları hariç).
    await launch(page, "Çark Denklemi", "Orta");
    const cark = await snap(page);
    const reads = await page.evaluate(() =>
      [...document.querySelectorAll<HTMLElement>('[data-denk-read="true"]')].map((c) => ({
        kind: c.dataset.cellKind,
        term: Number(c.dataset.denkTerm),
      })),
    );
    expect(reads.every((r) => r.kind === "number")).toBe(true);
    const numberRings = cark.cells.filter((ring) => ring[0]!.kind === "number").length;
    expect(reads.length).toBe(numberRings);
    expect(reads.map((r) => r.term)).toEqual(reads.map((_, i) => i));
    await page.evaluate(
      () => (window as unknown as { __denkilit: Bridge }).__denkilit.exit(),
    );
    await page.waitForSelector(".game-hero__howto");

    // isin: ışın rengi = merkez rozetin işareti (+ mor, − amber).
    await launch(page, "İşaret Işınları", "Zor");
    const isin = await snap(page);
    const rays = await page.evaluate(() =>
      [...document.querySelectorAll<HTMLElement>("[data-denk-ray]")].map((r) => ({
        op: r.dataset.denkRayOp,
        minus: r.classList.contains("is-minus"),
        hit: r.classList.contains("is-hit"),
        bg: getComputedStyle(r).backgroundColor,
      })),
    );
    expect(rays.length).toBe(isin.readers.length);
    for (let i = 0; i < rays.length; i++) {
      expect(rays[i]!.op).toBe(isin.readers[i]!.op);
      expect(rays[i]!.minus).toBe(isin.readers[i]!.op === "-");
    }
    const open = rays.filter((r) => !r.hit);
    const plus = open.find((r) => r.op === "+");
    const minus = open.find((r) => r.op === "-");
    expect(plus).toBeDefined();
    expect(minus).toBeDefined();
    expect(plus!.bg).not.toBe(minus!.bg);

    // K29: ışın yönündeki her sayı çipi, o ışının işaretiyle aynı renk halka taşır.
    const dirChips = await page.evaluate(() =>
      [...document.querySelectorAll<HTMLElement>("[data-denk-dir-op]")].map((c) => ({
        op: c.dataset.denkDirOp,
        minus: c.classList.contains("is-minus"),
        hit: c.classList.contains("is-hit"),
        shadow: getComputedStyle(c).boxShadow,
      })),
    );
    expect(dirChips.length).toBe(isin.readers.length * isin.rings);
    for (const chip of dirChips) {
      expect(chip.minus).toBe(chip.op === "-");
    }
    const openChips = dirChips.filter((c) => !c.hit);
    const plusChip = openChips.find((c) => c.op === "+");
    const minusChip = openChips.find((c) => c.op === "-");
    expect(plusChip).toBeDefined();
    expect(minusChip).toBeDefined();
    expect(plusChip!.shadow).not.toBe(minusChip!.shadow);

    // K29: HUD okuyucu çipleri — yalnız yön oku (büyük/kalın), +/− glifi yok;
    // çerçeve işaret renginde (is-plus/is-minus).
    const readers = await page.evaluate(() =>
      [...document.querySelectorAll<HTMLElement>("[data-denk-reader]")].map((el) => ({
        op: el.dataset.denkReaderOp,
        plus: el.classList.contains("is-plus"),
        minus: el.classList.contains("is-minus"),
        arrow: el.querySelector(".denk-reader__dir")?.textContent?.trim() ?? "",
        text: el.textContent ?? "",
        border: getComputedStyle(el).borderTopColor,
      })),
    );
    expect(readers.length).toBe(isin.readers.length);
    for (const r of readers) {
      expect(r.minus).toBe(r.op === "-");
      expect(r.plus).toBe(r.op === "+");
      expect(["↑", "↓", "→", "←"]).toContain(r.arrow);
      expect(r.text.includes("+")).toBe(false);
      expect(r.text.includes("−")).toBe(false);
    }
    const readerPlus = readers.find((r) => r.op === "+");
    const readerMinus = readers.find((r) => r.op === "-");
    expect(readerPlus).toBeDefined();
    expect(readerMinus).toBeDefined();
    expect(readerPlus!.border).not.toBe(readerMinus!.border);
  }, 90000);
});
