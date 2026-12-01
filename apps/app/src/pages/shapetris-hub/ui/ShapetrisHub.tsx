/**
 * ShapetrisHub — TetroVizyon giriş ekranı (UC-12, K17): mod kartları (Kampanya/
 * Günlük/Sonsuz) + her modun kendi zorluk butonları + checkpoint + ders. TÜRKÇE (FR-3.4).
 * Mod kartı kalıbı HarfGüder (Game7Hub) ile ortaktır — ANA-EKRAN FR-4.7.
 */
import { IonButton, IonCard, IonCardContent, IonCardTitle, IonContent, IonPage } from "@ionic/react";
import { useState } from "react";
import type { ShapetrisHintHost } from "@bulmacanya/games/shapetris";
import {
  readCheckpoint,
  readTheme,
  writeTheme,
  readCompleted,
  readDailyCompleted,
  readDailyDone,
  setTutorialDone,
  today,
  tutorialDone,
  writeCheckpoint,
  type CampaignDifficulty,
  type ShapetrisTheme,
} from "../lib/checkpoint";
import { GameHero, Icon } from "../../../shared/ui";
import { t, type TrKey } from "../../../shared/lib";
import { devLocksBypassed } from "../../../features/game-shell";

// shortcut: shell ipucu ekonomisi (coin/reklam kararı) FAZ-1'de geliyor;
//           şimdilik ipucu onayı her zaman verilir.
const hintHost: ShapetrisHintHost = { grant: async () => true };

const DIFFICULTIES: Array<{ id: CampaignDifficulty; name: string }> = [
  { id: "kolay", name: "Kolay" },
  { id: "orta", name: "Orta" },
  { id: "zor", name: "Zor" },
];

interface LaunchOptions {
  mode: "campaign" | "endless" | "daily";
  campaignDifficulty?: CampaignDifficulty;
  /** Sonsuz/günlük kademesi (0/1/2) — K23/K24. */
  difficulty?: 0 | 1 | 2;
  startLevel?: number;
  tutorial?: boolean;
  theme?: ShapetrisTheme;
}

async function launch(opts: LaunchOptions): Promise<void> {
  const { ShapetrisModule } = await import("@bulmacanya/games/shapetris");
  const module = new ShapetrisModule({
    hintHost,
    mode: opts.mode,
    difficulty: opts.difficulty ?? 0,
    campaignDifficulty: opts.campaignDifficulty ?? "kolay",
    startLevel: opts.startLevel ?? 0,
    tutorial: opts.tutorial ?? false,
    onTutorialDone: () => setTutorialDone(),
    theme: opts.theme ?? "neon",
  });
  module.on("saveRequested", (payload) => writeCheckpoint(payload.payload));
  await module.init();
  await module.start();
}

export function ShapetrisHub({ onBack }: { onBack: () => void }) {
  const [busy, setBusy] = useState(false);
  const [theme, setTheme] = useState<ShapetrisTheme>(() => readTheme());
  const checkpoint = readCheckpoint();
  const completed = readCompleted();
  const dailyCompleted = readDailyCompleted();
  const daily = readDailyDone();
  const devOpen = devLocksBypassed();

  const run = async (opts: LaunchOptions) => {
    if (busy) return;
    setBusy(true);
    try {
      await launch({ ...opts, theme });
    } finally {
      setBusy(false);
    }
  };

  const difficultyProgress = (difficulty: CampaignDifficulty): number => {
    if (checkpoint?.mode === "campaign" && checkpoint.difficulty === difficulty) {
      return Math.min(checkpoint.levelNo, 100);
    }
    return completed[difficulty] ? 100 : 0;
  };

  // Dev'de tüm kilitler açık (tek kaynak); prod'da kural.
  const locked = (difficulty: CampaignDifficulty): boolean => {
    if (devOpen) return false;
    if (difficulty === "orta") return !completed.kolay;
    if (difficulty === "zor") return !completed.orta;
    return false;
  };

  const dailyLocked = (difficulty: CampaignDifficulty): boolean => {
    if (devOpen) return false;
    if (difficulty === "orta") return !dailyCompleted.kolay;
    if (difficulty === "zor") return !dailyCompleted.orta;
    return false;
  };

  const endlessOpen = devOpen || completed.zor;
  const campaignCheckpoint = checkpoint?.mode === "campaign" ? checkpoint : null;
  const campaignLabel = campaignCheckpoint
    ? `${t("common.continue")} (${t(`tier.${campaignCheckpoint.difficulty}` as TrKey)} ${Math.min(campaignCheckpoint.levelNo + 1, 100)})`
    : t("common.start");

  const startLevelFor = (difficulty: CampaignDifficulty): number =>
    campaignCheckpoint?.difficulty === difficulty ? campaignCheckpoint.levelNo : 0;

  const todayDone = daily?.date === today();

  return (
    <IonPage>
      <IonContent className="shapetris-hub">
        <div className="bc-container">
          <GameHero
            icon="tetromino"
            title="TetroVizyon"
            description={t("games.shapetris.description")}
            onBack={onBack}
            onHowTo={() =>
              void run({ mode: "campaign", campaignDifficulty: "kolay", tutorial: true })
            }
            aside={
              <div className="theme-picker" role="group" aria-label={t("hub.theme")}>
                <button
                  type="button"
                  className={`theme-picker__item${theme === "casual" ? " is-active" : ""}`}
                  aria-pressed={theme === "casual"}
                  aria-label={`${t("hub.theme")} Casual`}
                  title="Casual"
                  onClick={() => {
                    setTheme("casual");
                    writeTheme("casual");
                  }}
                >
                  <Icon name="fish" size={18} />
                </button>
                <button
                  type="button"
                  className={`theme-picker__item${theme === "neon" ? " is-active" : ""}`}
                  aria-pressed={theme === "neon"}
                  aria-label={`${t("hub.theme")} Neon`}
                  title="Neon"
                  onClick={() => {
                    setTheme("neon");
                    writeTheme("neon");
                  }}
                >
                  <Icon name="bolt" size={18} />
                </button>
              </div>
            }
          />

          <div style={{ padding: "8px 16px", display: "flex", flexDirection: "column", gap: 8 }}>
            <IonCard>
              <IonCardTitle style={{ padding: "8px 12px" }}>{t("hub.campaign")}</IonCardTitle>
              <IonCardContent>
                <p>Bölümleri sırayla çöz; üst zorluklar tamamlanınca açılır.</p>
                <IonButton
                  expand="block"
                  disabled={busy}
                  onClick={() =>
                    void run({
                      mode: "campaign",
                      campaignDifficulty: campaignCheckpoint?.difficulty ?? "kolay",
                      difficulty: (DIFFICULTIES.findIndex(
                        (d) => d.id === (campaignCheckpoint?.difficulty ?? "kolay"),
                      ) as 0 | 1 | 2),
                      startLevel: campaignCheckpoint?.levelNo ?? 0,
                      tutorial: !tutorialDone(),
                    })
                  }
                >
                  {campaignLabel}
                </IonButton>
                <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginTop: 8 }}>
                  {DIFFICULTIES.map((d, i) => (
                    <IonButton
                      key={d.id}
                      size="small"
                      disabled={busy || locked(d.id)}
                      onClick={() =>
                        void run({
                          mode: "campaign",
                          campaignDifficulty: d.id,
                          difficulty: i as 0 | 1 | 2,
                          startLevel: startLevelFor(d.id),
                          tutorial: !tutorialDone(),
                        })
                      }
                    >
                      {t(`tier.${d.id}` as TrKey)}
                      {locked(d.id) ? <Icon name="lock" size={16} /> : ""}
                    </IonButton>
                  ))}
                </div>
                <p style={{ fontSize: 12, color: "#999999", marginTop: 6 }}>
                  {DIFFICULTIES.filter((d) => !locked(d.id))
                    .map((d) => `${t(`tier.${d.id}` as TrKey)} ${difficultyProgress(d.id)}/100`)
                    .join(" · ")}
                </p>
              </IonCardContent>
            </IonCard>

            <IonCard>
              <IonCardTitle style={{ padding: "8px 12px" }}>
                {t("hub.dailyPuzzle")} {todayDone ? <Icon name="check" size={16} /> : ""}
              </IonCardTitle>
              <IonCardContent>
                <p>{todayDone ? t("hub.todayDone") : t("hub.todayPuzzle")}</p>
                <IonButton
                  expand="block"
                  disabled={busy || todayDone}
                  onClick={() => void run({ mode: "daily", difficulty: 0 })}
                >
                  Oyna
                </IonButton>
                <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginTop: 8 }}>
                  {DIFFICULTIES.map((d, i) => (
                    <IonButton
                      key={d.id}
                      size="small"
                      disabled={busy || todayDone || dailyLocked(d.id)}
                      onClick={() => void run({ mode: "daily", difficulty: i as 0 | 1 | 2 })}
                    >
                      {t(`tier.${d.id}` as TrKey)}
                      {dailyLocked(d.id) ? <Icon name="lock" size={16} /> : ""}
                    </IonButton>
                  ))}
                </div>
              </IonCardContent>
            </IonCard>

            <IonCard>
              <IonCardTitle style={{ padding: "8px 12px" }}>
                Sonsuz Mod {endlessOpen ? "" : <Icon name="lock" size={16} />}
              </IonCardTitle>
              <IonCardContent>
                <p>
                  {endlessOpen
                    ? t("hub.endlessPuzzle")
                    : t("hub.endlessLocked")}
                </p>
                <IonButton
                  expand="block"
                  disabled={busy || !endlessOpen}
                  onClick={() => void run({ mode: "endless", difficulty: 0 })}
                >
                  Başla
                </IonButton>
                <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginTop: 8 }}>
                  {DIFFICULTIES.map((d, i) => (
                    <IonButton
                      key={d.id}
                      size="small"
                      disabled={busy || !endlessOpen}
                      onClick={() => void run({ mode: "endless", difficulty: i as 0 | 1 | 2 })}
                    >
                      {t(`tier.${d.id}` as TrKey)}
                    </IonButton>
                  ))}
                </div>
              </IonCardContent>
            </IonCard>
          </div>
        </div>
      </IonContent>
    </IonPage>
  );
}
