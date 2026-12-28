/**
 * DilliDüdük (dilliduduk) e2e — 3 mod × 3 kademe (Kasa Kilidi / Düdük Dinle /
 * Anlam Avı) + kilit + ders + ipucu/coin + ses/MP3 manifest + anlam balonu.
 *
 * Çalıştırma: DD_E2E=1 bun test e2e/dilliduduk.e2e.test.ts
 */
import { afterAll, afterEach, beforeAll, describe, expect, test } from "bun:test";
import { existsSync, statSync } from "node:fs";
import { fileURLToPath } from "node:url";
import type { Browser, BrowserContext, Page } from "playwright-core";
import { audioUrl } from "../src/dilliduduk/ui/audioManifest";
import { BASE, launchBrowser } from "./lib";

const RUN = process.env.DD_E2E === "1";

interface Reel {
  lang: "tr" | "en" | "ru";
  words: string[];
  audioKeys: string[];
  glosses: string[];
  index: number;
  locked: boolean;
  matched: boolean;
  targetIndex: number;
}

interface Snap {
  mode: "kasa" | "dinle" | "anlam";
  tier: "kolay" | "orta" | "zor";
  levelNo: number;
  phase: "playing" | "victory";
  playerLang: "tr" | "en" | "ru";
  reels: Reel[];
  clue: { kind: "word" | "audio" | "gloss"; text?: string; audioKey?: string };
  moves: number;
  par: number;
  score: number;
  stars: number;
  solved: boolean;
  hintReel: number | null;
  hintDir: -1 | 1 | null;
  hintUsed: boolean;
  hintAvailable: boolean;
  wrongConfirms: number;
  showTutorial: boolean;
}

interface Bridge {
  getSnapshot(): Snap;
  rotate(reel: number, delta: -1 | 1): void;
  confirm(): void;
  requestHint(type: "ipucu"): Promise<boolean>;
  clearHint(): void;
  dismissTutorial(): void;
  restart(): void;
  nextLevel(): void;
  exit(): void;
}

const snap = (page: Page): Promise<Snap> =>
  page.evaluate(
    () => (window as unknown as { __dilliduduk: Bridge }).__dilliduduk.getSnapshot(),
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
}

async function openHub(
  page: Page,
  opts: { forceLocks?: boolean; coins?: number } = {},
): Promise<void> {
  await openHome(page, opts);
  await page.locator(".game-card", { hasText: "DilliDüdük" }).click();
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
    () => Boolean((window as unknown as { __dilliduduk?: unknown }).__dilliduduk),
    null,
    { timeout: 20000 },
  );
  if (dismissTutorial) {
    await page.waitForSelector("[data-dd-stage]", { timeout: 5000 });
    await page.waitForTimeout(150);
    await page.evaluate(() => {
      const bridge = (window as unknown as { __dilliduduk: Bridge }).__dilliduduk;
      if (bridge.getSnapshot().showTutorial) bridge.dismissTutorial();
    });
    await page.waitForFunction(() => !document.querySelector(".tutorial-modal"), null, {
      timeout: 5000,
    });
  }
  return snap(page);
}

const rotate = (page: Page, reel: number, delta: -1 | 1): Promise<void> =>
  page.evaluate(
    ({ r, d }) =>
      (window as unknown as { __dilliduduk: Bridge }).__dilliduduk.rotate(r, d),
    { r: reel, d: delta },
  );

/** Çarkları hedef konuma en kısa yoldan çevir (snapshot.targetIndex); onay yok. */
async function align(page: Page): Promise<Snap> {
  for (let guard = 0; guard < 80; guard++) {
    const s = await snap(page);
    if (s.phase !== "playing") return s;
    const r = s.reels.findIndex((reel) => !reel.locked && reel.index !== reel.targetIndex);
    if (r < 0) return s;
    const reel = s.reels[r]!;
    const n = reel.words.length;
    const forward = (((reel.targetIndex - reel.index) % n) + n) % n;
    await rotate(page, r, forward <= n - forward ? 1 : -1);
  }
  return snap(page);
}

/** Hizala + mandal onayı (K16). */
async function solve(page: Page): Promise<Snap> {
  await align(page);
  const s = await snap(page);
  if (s.phase === "playing") {
    await page.evaluate(() =>
      (window as unknown as { __dilliduduk: Bridge }).__dilliduduk.confirm(),
    );
  }
  return snap(page);
}

const MODES = [
  { label: "Kasa Kilidi", id: "kasa" },
  { label: "Düdük Dinle", id: "dinle" },
  { label: "Anlam Avı", id: "anlam" },
] as const;

const TIERS = [
  { label: "Kolay", id: "kolay", coin: 0 },
  { label: "Orta", id: "orta", coin: 1 },
  { label: "Zor", id: "zor", coin: 2 },
] as const;

describe.skipIf(!RUN)("DilliDüdük e2e — 3 mod × 3 kademe", () => {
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

  const newPage = async (
    opts: { forceLocks?: boolean; coins?: number } = {},
  ): Promise<Page> => {
    const context = await browser.newContext({ viewport: { width: 1440, height: 950 } });
    contexts.push(context);
    const page = await context.newPage();
    await openHub(page, opts);
    return page;
  };

  test("AK-4.1: ana ekran kartı DilliDüdük + skill tag'leri (Kelime, Hafıza, Zeka)", async () => {
    const context = await browser.newContext({ viewport: { width: 1440, height: 950 } });
    contexts.push(context);
    const page = await context.newPage();
    await openHome(page);
    const card = page.locator(".game-card", { hasText: "DilliDüdük" });
    expect(await card.count()).toBe(1);
    const tags = await card.locator(".skill-tag").allInnerTexts();
    expect(tags).toEqual(["Kelime", "Hafıza", "Zeka"]);
  });

  test("AK-4.1: hub başlığı + 3 mod kartı + kilitler (forceLocks)", async () => {
    const page = await newPage({ forceLocks: true });
    expect(await page.locator(".game-hero__title").innerText()).toBe("DilliDüdük");
    for (const mode of MODES) {
      expect(await page.locator("ion-card", { hasText: mode.label }).count()).toBe(1);
    }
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
        expect(start.playerLang).toBe("tr");
        expect(start.reels).toHaveLength(3);
        const words = tier.id === "kolay" ? 3 : tier.id === "orta" ? 5 : 10;
        for (const reel of start.reels) {
          expect(reel.words).toHaveLength(words);
          expect(reel.audioKeys.every((k) => k.startsWith(`${reel.lang}/`))).toBe(true);
          expect(reel.glosses.every((g) => g.length > 0)).toBe(true);
        }
        if (mode.id === "anlam") {
          expect(start.reels.every((r) => !r.locked)).toBe(true);
          expect(start.clue.kind).toBe("gloss");
          expect((start.clue.text ?? "").length).toBeGreaterThan(0);
        } else {
          const locked = start.reels.filter((r) => r.locked);
          expect(locked).toHaveLength(1);
          expect(locked[0]!.lang).toBe("tr");
          expect(locked[0]!.index).toBe(locked[0]!.targetIndex);
          expect(start.clue.kind).toBe(mode.id === "kasa" ? "word" : "audio");
        }

        const end = await solve(page);
        expect(end.phase).toBe("victory");
        expect(end.stars).toBe(3);
        expect(end.moves).toBe(end.par);
        expect(end.score).toBeGreaterThan(0);

        const saved = await page.evaluate(() =>
          JSON.parse(localStorage.getItem("dilliduduk.progress") ?? "[]"),
        );
        expect(
          (saved as { mode: string; tier: string; levelsDone: number }[]).some(
            (p) => p.mode === mode.id && p.tier === tier.id && p.levelsDone >= 1,
          ),
        ).toBe(true);
        expect(await balance(page)).toBe(200 + tier.coin);
        const profileSkills = await skills(page);
        expect(profileSkills.kelime).toBeGreaterThanOrEqual(1);
        expect(profileSkills.hafiza).toBeGreaterThanOrEqual(1);
        if (tier.id === "zor") expect(profileSkills.zeka).toBeGreaterThanOrEqual(1);
        else expect(profileSkills.zeka ?? 0).toBe(0);

        await page.waitForSelector(".level-end", { timeout: 5000 });
        expect(await page.locator("[data-dd-next]").count()).toBe(1);
      }, 120000);
    }
  }

  test("AK-4.2: moda özel 2 adımlık ders ilk açılışta; bayraklar bağımsız", async () => {
    const page = await newPage();
    await launch(page, "Kasa Kilidi", "Kolay", false);
    await page.waitForSelector(".tutorial-modal", { timeout: 5000 });
    expect(await page.locator(".tutorial-modal__title").innerText()).toContain(
      "Kasa Kilidi — Nasıl Oynanır?",
    );
    expect(await page.locator(".tutorial-modal__dot").count()).toBe(2);
    await page.locator(".tutorial-modal .game-btn:not(.game-btn--ghost)").click();
    expect(await page.locator(".tutorial-modal__step").innerText()).toBe("2 / 2");
    await page.locator(".tutorial-modal .game-btn--ghost").click();
    await page.waitForSelector(".tutorial-modal", { state: "detached" });
    expect(
      await page.evaluate(() => localStorage.getItem("dilliduduk.tutorial.kasa")),
    ).toBe("1");
    expect(
      await page.evaluate(() => localStorage.getItem("dilliduduk.tutorial.dinle")),
    ).toBeNull();
    await page.evaluate(
      () => (window as unknown as { __dilliduduk: Bridge }).__dilliduduk.exit(),
    );
    await page.waitForSelector(".game-hero__howto");
    await launch(page, "Düdük Dinle", "Kolay", false);
    await page.waitForSelector(".tutorial-modal", { timeout: 5000 });
    expect(await page.locator(".tutorial-modal__title").innerText()).toContain(
      "Düdük Dinle — Nasıl Oynanır?",
    );
  }, 60000);

  test("AK-5.1: ipucu 1 coin, seviye başına 1; çark + yön işaretlenir; bakiye 0'da disabled", async () => {
    const page = await newPage({ coins: 50 });
    await launch(page, "Anlam Avı", "Kolay");
    const start = await snap(page);
    expect(start.hintAvailable).toBe(true);

    await page.locator('.game-screen__rail--right .game-action[title="İpucu"]').click();
    await page.waitForSelector("[data-hint-sheet]");
    expect(await page.locator("[data-hint-cost]").innerText()).toContain("1");
    await page.locator(".hint-sheet__btn").click();
    await page.waitForFunction(
      () =>
        (window as unknown as { __dilliduduk: Bridge }).__dilliduduk.getSnapshot()
          .hintReel !== null,
    );
    const hinted = await snap(page);
    expect(hinted.hintReel).not.toBeNull();
    expect(hinted.hintDir === 1 || hinted.hintDir === -1).toBe(true);
    expect(hinted.hintAvailable).toBe(false);
    expect(await balance(page)).toBe(49);
    // Chip yok: çarkın kendisi yanar.
    expect(await page.locator(".dd-hintline").count()).toBe(0);

    // Ortak mekanizma: çark hedef kelimeye döner ve kendi kilidini vurur.
    await page.waitForFunction(
      (r) => {
        const s = (window as unknown as { __dilliduduk: Bridge }).__dilliduduk.getSnapshot();
        const reel = s.reels[r]!;
        return reel.locked && reel.index === reel.targetIndex;
      },
      hinted.hintReel!,
    );
    const landed = (await snap(page)).reels[hinted.hintReel!]!;
    expect(landed.locked).toBe(true);
    expect(landed.index).toBe(landed.targetIndex);
    expect(
      await page.locator(`[data-dd-reel="${hinted.hintReel}"]`).getAttribute("class"),
    ).toContain("is-hint");

    // Sabit: manuel dönüş no-op, ipucu yanık kalır.
    const beforeNoop = await snap(page);
    await rotate(page, hinted.hintReel!, hinted.hintDir!);
    const after = await snap(page);
    expect(after.moves).toBe(beforeNoop.moves);
    expect(after.reels[hinted.hintReel!]!.index).toBe(landed.index);
    expect(after.hintReel).toBe(hinted.hintReel);
    // Seviye başına 1 hak: ikinci istek reddedilir.
    expect(
      await page.evaluate(() =>
        (window as unknown as { __dilliduduk: Bridge }).__dilliduduk.requestHint("ipucu"),
      ),
    ).toBe(false);

    const poor = await newPage({ coins: 0 });
    await launch(poor, "Anlam Avı", "Kolay");
    await poor.locator('.game-screen__rail--right .game-action[title="İpucu"]').click();
    await poor.waitForSelector("[data-hint-sheet]");
    expect(await poor.locator(".hint-sheet__btn").isDisabled()).toBe(true);
  }, 60000);

  test("AK-3.1/K6: megafon + anlam balonu + MP3 manifest dosyaları mevcut", async () => {
    const page = await newPage({ coins: 0 });
    const start = await launch(page, "Kasa Kilidi", "Kolay");
    // Anlam balonu: ? butonuna bas → oynanan dilde anlam görünür.
    await page.locator('[data-dd-meaning="1"]').click();
    await page.waitForSelector("[data-dd-meaning-text]");
    const meaning = await page.locator("[data-dd-meaning-text]").innerText();
    expect(meaning.length).toBeGreaterThan(0);
    // Megafon tıklamaları hata vermez (clue + çark).
    await page.locator("[data-dd-clue-audio]").click();
    await page.locator('[data-dd-audio="1"]').click();
    await page.waitForTimeout(150);

    // Bundle MP3'ler: manifest URL'leri gerçek dosyaya çözülür ve > 0 bayt.
    for (const key of ["tr/cat", "en/cat", "ru/cat"]) {
      const url = audioUrl(key);
      expect(url, key).not.toBeNull();
      const path = fileURLToPath(url!);
      expect(existsSync(path), key).toBe(true);
      expect(statSync(path).size, key).toBeGreaterThan(500);
    }
    // Çarktaki her kelimenin ses anahtarı manifestte var.
    for (const reel of start.reels) {
      for (const key of reel.audioKeys) expect(audioUrl(key), key).not.toBeNull();
    }
  }, 60000);

  test("AK-2.2: dinle modu kilitli çarkı gizler; anlam modu tüm çarkları döndürür ve zafer öncesi eşleşme rengi yok", async () => {
    const page = await newPage({ coins: 0 });
    const dinle = await launch(page, "Düdük Dinle", "Kolay");
    expect(dinle.mode).toBe("dinle");
    // Kilitli (oynanan dil) çarkta kelime metni yok, dinleme butonu var.
    expect(await page.locator('[data-dd-reel="0"] [data-dd-word]').count()).toBe(0);
    expect(await page.locator('[data-dd-reel="0"] [data-dd-clue-audio]').count()).toBe(1);
    expect(await page.locator('[data-dd-reel="1"] [data-dd-word]').count()).toBe(1);
    expect(await page.locator('[data-dd-spin-up="0"]').isDisabled()).toBe(true);
    await page.evaluate(
      () => (window as unknown as { __dilliduduk: Bridge }).__dilliduduk.exit(),
    );
    await page.waitForSelector(".game-hero__howto");

    const anlam = await launch(page, "Anlam Avı", "Kolay");
    expect(anlam.mode).toBe("anlam");
    for (let r = 0; r < 3; r++) {
      expect(await page.locator(`[data-dd-spin-up="${r}"]`).isDisabled()).toBe(false);
    }
    // Bir çarkı hedefe getir: snapshot matched=true ama UI'da eşleşme rengi yok.
    const r0 = anlam.reels[0]!;
    const n = r0.words.length;
    const forward = (((r0.targetIndex - r0.index) % n) + n) % n;
    const dir: -1 | 1 = forward <= n - forward ? 1 : -1;
    for (let i = 0; i < Math.min(forward, n - forward); i++) await rotate(page, 0, dir);
    const mid = await snap(page);
    expect(mid.reels[0]!.matched).toBe(true);
    expect(mid.phase).toBe("playing");
    expect(await page.locator(".dd-reel.is-matched").count()).toBe(0);
  }, 60000);

  test("K14: çark dikey sürükleyerek döner (mouse drag) + dokunma bölgesi ±1", async () => {
    const page = await newPage({ coins: 0 });
    const start = await launch(page, "Kasa Kilidi", "Kolay");
    const reel = start.reels[1]!;
    const n = reel.words.length;
    const drum = await page.locator('[data-dd-drum="1"]').boundingBox();
    expect(drum).not.toBeNull();
    const cx = drum!.x + drum!.width / 2;
    const cy = drum!.y + drum!.height / 2;
    const rowH = drum!.height / 3;
    // Yukarı sürükle (1 satır) → ileri 1 adım, hamle +1.
    await page.mouse.move(cx, cy);
    await page.mouse.down();
    for (let i = 1; i <= 6; i++) await page.mouse.move(cx, cy - (rowH * i) / 6);
    await page.mouse.up();
    const afterUp = await snap(page);
    expect(afterUp.moves).toBe(1);
    expect(afterUp.reels[1]!.index).toBe((reel.index + 1) % n);
    // Aşağı sürükle (2 satır) → geri 2 adım, hamle +2.
    const drum2 = await page.locator('[data-dd-drum="1"]').boundingBox();
    const cy2 = drum2!.y + drum2!.height / 2;
    await page.mouse.move(cx, cy2);
    await page.mouse.down();
    for (let i = 1; i <= 8; i++) await page.mouse.move(cx, cy2 + (rowH * 2 * i) / 8);
    await page.mouse.up();
    const afterDown = await snap(page);
    expect(afterDown.moves).toBe(3);
    expect(afterDown.reels[1]!.index).toBe((reel.index - 1 + n) % n);
    // Görünmez dokunma bölgesi: aşağı bölgeye tıkla → +1.
    await page.locator('[data-dd-spin-down="2"]').click();
    const afterTap = await snap(page);
    expect(afterTap.moves).toBe(4);
    expect(afterTap.reels[2]!.index).toBe((start.reels[2]!.index + 1) % n);
  }, 60000);

  test("K14: 360px'te butonlar kelimeyle çakışmaz, taşma yok; mandal zaferde açılır", async () => {
    const context = await browser.newContext({ viewport: { width: 360, height: 640 } });
    contexts.push(context);
    const page = await context.newPage();
    await openHub(page, { coins: 0 });
    const start = await launch(page, "Kasa Kilidi", "Kolay");
    for (let r = 0; r < start.reels.length; r++) {
      const word = await page.locator(`[data-dd-word="${r}"]`).boundingBox();
      const mega = await page.locator(`[data-dd-audio="${r}"]`).boundingBox();
      const meaning = await page.locator(`[data-dd-meaning="${r}"]`).boundingBox();
      expect(word).not.toBeNull();
      expect(mega).not.toBeNull();
      expect(meaning).not.toBeNull();
      const intersects = (a: typeof word, b: typeof word) =>
        a!.x < b!.x + b!.width &&
        a!.x + a!.width > b!.x &&
        a!.y < b!.y + b!.height &&
        a!.y + a!.height > b!.y;
      expect(intersects(word, mega), `reel ${r} mega`).toBe(false);
      expect(intersects(word, meaning), `reel ${r} meaning`).toBe(false);
    }
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth + 1,
    );
    expect(overflow).toBe(false);
    // Mandal: başta kapalı, zaferde açık.
    expect(
      await page.locator("[data-dd-latch]").evaluate((el) => el.classList.contains("is-open")),
    ).toBe(false);
    const end = await solve(page);
    expect(end.phase).toBe("victory");
    expect(
      await page.locator("[data-dd-latch]").evaluate((el) => el.classList.contains("is-open")),
    ).toBe(true);
  }, 60000);

  test("K14.7: aktif kelime çarkın ORTA satırında, kalın (payline)", async () => {
    const page = await newPage({ coins: 0 });
    const start = await launch(page, "Kasa Kilidi", "Orta");
    for (let r = 0; r < start.reels.length; r++) {
      const drum = await page.locator(`[data-dd-drum="${r}"]`).boundingBox();
      const word = await page.locator(`[data-dd-word="${r}"]`).boundingBox();
      expect(drum).not.toBeNull();
      expect(word).not.toBeNull();
      const drumMid = drum!.y + drum!.height / 2;
      const wordMid = word!.y + word!.height / 2;
      expect(Math.abs(wordMid - drumMid), `reel ${r} orta satır`).toBeLessThanOrEqual(2);
      const weight = await page
        .locator(`[data-dd-word="${r}"]`)
        .evaluate((el) => getComputedStyle(el).fontWeight);
      expect(Number(weight)).toBeGreaterThanOrEqual(900);
      // Üst ve alt komşu satırlar görünür (soluk).
      const rows = await page.locator(`[data-dd-drum="${r}"] .slot-reel__row`).count();
      expect(rows).toBe(5);
    }
  }, 60000);

  test("K14.8: ? anlamı tüm kasa genişliğinde açar + vurgulu dil etiketi; aynı anda tek panel", async () => {
    const page = await newPage({ coins: 0 });
    const start = await launch(page, "Kasa Kilidi", "Kolay");
    await page.locator('[data-dd-meaning="1"]').click();
    await page.waitForSelector("[data-dd-meaning-panel]");
    expect(await page.locator("[data-dd-meaning-panel]").count()).toBe(1);
    const reels = await page.locator("[data-dd-reels]").boundingBox();
    const panel = await page.locator("[data-dd-meaning-panel]").boundingBox();
    expect(reels).not.toBeNull();
    expect(panel).not.toBeNull();
    // Panel çarklar satırının tamamı kadar geniş (tek çark sütunu değil).
    expect(panel!.width).toBeGreaterThanOrEqual(reels!.width - 2);
    // Vurgulu dil etiketi o çarkın dili (İngilizce).
    expect(await page.locator("[data-dd-meaning-lang]").innerText()).toBe("ENGLISH");
    expect(await page.locator("[data-dd-meaning-panel]").getAttribute("data-dd-meaning-panel")).toBe("1");
    const meaning = await page.locator("[data-dd-meaning-text]").innerText();
    expect(meaning).toContain(start.reels[1]!.words[start.reels[1]!.index]!);

    // Başka çarka ? → tek panel yeni dile geçer (2 panel olmaz).
    await page.locator('[data-dd-meaning="2"]').click();
    expect(await page.locator("[data-dd-meaning-panel]").count()).toBe(1);
    expect(await page.locator("[data-dd-meaning-lang]").innerText()).toBe("РУССКИЙ");
    expect(await page.locator("[data-dd-meaning-panel]").getAttribute("data-dd-meaning-panel")).toBe("2");

    // Kapat butonu.
    await page.locator("[data-dd-meaning-close]").click();
    expect(await page.locator("[data-dd-meaning-panel]").count()).toBe(0);

    // Dar ekranda panel taşmaz.
    const context = await browser.newContext({ viewport: { width: 360, height: 640 } });
    contexts.push(context);
    const narrow = await context.newPage();
    await openHub(narrow, { coins: 0 });
    await launch(narrow, "Kasa Kilidi", "Kolay");
    await narrow.locator('[data-dd-meaning="1"]').click();
    await narrow.waitForSelector("[data-dd-meaning-panel]");
    expect(
      await narrow.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1),
    ).toBe(false);
  }, 60000);

  test("K15: hub'dan dil seçimi (min 2) — 2 çark, oynanan dil kilitli; seçim kalıcı", async () => {
    const page = await newPage({ coins: 0 });
    for (const lang of ["tr", "en", "ru"]) {
      expect(
        await page.locator(`[data-dd-lang-chip="${lang}"]`).evaluate((el) =>
          el.classList.contains("is-active"),
        ),
      ).toBe(true);
    }
    // RU'yu kapat → 2 dil kalır; TR artık kapatılamaz (min 2).
    await page.locator('[data-dd-lang-chip="ru"]').click();
    expect(
      await page.locator('[data-dd-lang-chip="ru"]').evaluate((el) => el.classList.contains("is-active")),
    ).toBe(false);
    expect(await page.evaluate(() => localStorage.getItem("dilliduduk.langs"))).toBe(
      JSON.stringify(["tr", "en"]),
    );
    expect(await page.locator('[data-dd-lang-chip="tr"]').isDisabled()).toBe(true);
    expect(await page.locator('[data-dd-lang-chip="en"]').isDisabled()).toBe(true);
    expect(await page.locator('[data-dd-lang-chip="ru"]').isDisabled()).toBe(false);

    // TR + EN ile başla: 2 çark, TR kilitli, EN döner.
    const start = await launch(page, "Kasa Kilidi", "Kolay");
    expect(start.reels.map((r) => r.lang)).toEqual(["tr", "en"]);
    expect(start.reels[0]!.locked).toBe(true);
    expect(start.reels[1]!.locked).toBe(false);
    expect(await page.locator("[data-dd-reels]").getAttribute("data-dd-count")).toBe("2");
    const drum0 = await page.locator('[data-dd-drum="0"]').boundingBox();
    const drum1 = await page.locator('[data-dd-drum="1"]').boundingBox();
    // 2 çark tek satırı paylaşır (yan yana).
    expect(Math.abs(drum0!.y - drum1!.y)).toBeLessThan(4);
    expect(drum0!.width).toBeGreaterThan(250);
    // Kilitli çark döndürülemez; serbest çark çözümü açar.
    await rotate(page, 0, 1);
    expect((await snap(page)).moves).toBe(0);
    const end = await solve(page);
    expect(end.phase).toBe("victory");

    // Temel dil seçili değil: EN + RU, oynanan dil TR → kilit yok, ipucu TR.
    await page.evaluate(() =>
      (window as unknown as { __dilliduduk: Bridge }).__dilliduduk.exit(),
    );
    await page.waitForSelector(".game-hero__howto");
    await page.evaluate(() =>
      localStorage.setItem("dilliduduk.langs", JSON.stringify(["en", "ru"])),
    );
    await page.reload({ waitUntil: "networkidle" });
    await page.locator(".game-card", { hasText: "DilliDüdük" }).click();
    await page.waitForTimeout(200);
    expect(
      await page.locator('[data-dd-lang-chip="tr"]').evaluate((el) => el.classList.contains("is-active")),
    ).toBe(false);
    const two = await launch(page, "Kasa Kilidi", "Kolay");
    expect(two.reels.map((r) => r.lang)).toEqual(["en", "ru"]);
    expect(two.reels.every((r) => !r.locked)).toBe(true);
    expect(two.clue.kind).toBe("word");
    expect((two.clue.text ?? "").length).toBeGreaterThan(0);
    expect((await solve(page)).phase).toBe("victory");
  }, 60000);

  test("K16: mandal onay butonu — hizalama tek başına geçmez; yanlış onay sarsar, doğru onay açar", async () => {
    const page = await newPage({ coins: 0 });
    const start = await launch(page, "Kasa Kilidi", "Kolay");
    const latch = page.locator("[data-dd-confirm]");
    expect(await latch.count()).toBe(1);
    expect(await latch.evaluate((el) => el.tagName)).toBe("BUTTON");
    expect(await latch.getAttribute("aria-label")).toContain("Kilidi aç");

    // Başlangıçta hizalı değil → mandala bas: sarsıntı + mesaj, zafer yok.
    await latch.click();
    await page.waitForSelector("[data-dd-wrong]", { timeout: 3000 });
    const wrong = await snap(page);
    expect(wrong.phase).toBe("playing");
    expect(wrong.wrongConfirms).toBe(1);
    expect(wrong.moves).toBe(0);
    expect(wrong.score).toBe(0);
    expect(
      await latch.evaluate((el) => el.classList.contains("is-wrong")),
    ).toBe(true);
    expect(
      await latch.evaluate((el) => el.classList.contains("is-open")),
    ).toBe(false);

    // Çarkları hizala ama mandala basma: hâlâ oyunda, mandal kapalı.
    const aligned = await align(page);
    expect(aligned.solved).toBe(true);
    expect(aligned.phase).toBe("playing");
    expect(aligned.moves).toBe(start.par);
    expect(
      await latch.evaluate((el) => el.classList.contains("is-open")),
    ).toBe(false);
    expect(await page.locator(".level-end").count()).toBe(0);

    // Mandal onayı → zafer, mandal açılır, modal gelir.
    await latch.click();
    await page.waitForFunction(
      () =>
        (window as unknown as { __dilliduduk: Bridge }).__dilliduduk.getSnapshot()
          .phase === "victory",
    );
    const won = await snap(page);
    expect(won.stars).toBe(3);
    expect(won.score).toBeGreaterThan(0);
    expect(
      await latch.evaluate((el) => el.classList.contains("is-open")),
    ).toBe(true);
    await page.waitForSelector(".level-end", { timeout: 5000 });
    expect(await page.locator("[data-dd-next]").count()).toBe(1);
  }, 60000);

  test("restart yeni kilit, nextLevel bölümü ilerletir", async () => {
    const page = await newPage({ coins: 0 });
    const start = await launch(page, "Kasa Kilidi", "Orta");
    const key = (s: Snap) => s.reels.map((r) => `${r.lang}:${r.words.join(",")}`).join("|");
    await rotate(page, 1, 1);
    expect((await snap(page)).moves).toBe(1);
    await page.evaluate(
      () => (window as unknown as { __dilliduduk: Bridge }).__dilliduduk.restart(),
    );
    const restarted = await snap(page);
    expect(restarted.moves).toBe(0);
    expect(key(restarted)).not.toBe(key(start));
    await page.evaluate(
      () => (window as unknown as { __dilliduduk: Bridge }).__dilliduduk.nextLevel(),
    );
    expect((await snap(page)).levelNo).toBe(1);
  }, 60000);
});
