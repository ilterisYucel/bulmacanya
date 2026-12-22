import { describe, expect, test } from "bun:test";
import { t, type TrKey } from "./i18n";

describe("i18n — kontrat (ANA-EKRAN FR-5.3)", () => {
  test("AK-5.1: bilinmeyen anahtar kendini döner", () => {
    expect(t("olmayan.anahtar" as TrKey)).toBe("olmayan.anahtar");
  });

  test("yeni anahtarlar TR metin döner", () => {
    expect(t("common.coin")).toBe("İpucu");
    expect(t("settings.title")).toBe("Ayarlar");
    expect(t("games.shapetris.title")).toBe("TetroVizyon");
    expect(t("profile.kelime")).toBe("Kelime");
    expect(t("profile.rank.efsane")).toBe("Efsane");
    expect(t("profile.rank.efsane", "en")).toBe("Legend");
    expect(t("profile.toNextLevel", "en")).toBe("Next level in");
  });
});
