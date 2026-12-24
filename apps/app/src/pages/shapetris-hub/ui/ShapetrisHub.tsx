/**
 * ShapetrisHub — TetroVizyon giriş ekranı (UC-12, K17): mod kartları (Kampanya/
 * Günlük/Sonsuz) + her modun kendi zorluk butonları + checkpoint + ders. TÜRKÇE (FR-3.4).
 * Mod kartı kalıbı HarfGüder (Game7Hub) ile ortaktır — ANA-EKRAN FR-4.7.
 */
import { IonButton, IonCard, IonCardContent, IonCardTitle, IonContent, IonPage } from "@ionic/react";
import { useState } from "react";
import type { ShapetrisHintHost } from "@bulmacanya/games/shapetris";
import { HINT_COSTS } from "@bulmacanya/games/shapetris/hints";
import {
  readCheckpoint,
  readTheme,
  writeTheme,
  readCompleted,
  readDailyProgress,
  readDailyHourLimit,
  dailySolvedCount,
  dailyTotalSolved,
  firstUnsolvedSlot,
  DAILY_SLOTS,
  setTutorialDone,
  tutorialDone,
  writeCheckpoint,
  type CampaignDifficulty,
  type ShapetrisTheme,
} from "../lib/checkpoint";
import { GameHero, Icon, ThemePicker } from "../../../shared/ui";
import { t, type TrKey } from "../../../shared/lib";
import { CoinButton } from "../../../features/purchases";
import { devLocksBypassed, setActiveModule, coinHintHost } from "../../../features/game-shell";

// shortcut: shell ipucu ekonomisi (coin/reklam kararı) FAZ-1'de geliyor;
//           şimdilik ipucu onayı her zaman verilir.
const hintHost: ShapetrisHintHost = coinHintHost(HINT_COSTS);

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
  /** Günlük: başlangıç saat yuvası (0..23). */
  startLevel?: number;
  dailyHour?: number;
  dailyFirst?: boolean;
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
    dailyHour: opts.dailyHour,
    dailyFirst: opts.dailyFirst,
    tutorial: opts.tutorial ?? false,
    onTutorialDone: () => setTutorialDone(),
    theme: opts.theme ?? "neon",
  });
  module.on("saveRequested", (payload) => writeCheckpoint(payload.payload));
  setActiveModule(module);
  await module.init();
  await module.start();
}

export function ShapetrisHub({ onBack }: { onBack: () => void }) {
  const [busy, setBusy] = useState(false);
  const [theme, setTheme] = useState<ShapetrisTheme>(() => readTheme());
  const [dailyDiff, setDailyDiff] = useState<CampaignDifficulty>("kolay");
  const checkpoint = readCheckpoint();
  const completed = readCompleted();
  const dailyProgress = readDailyProgress();
  const dailyHour = readDailyHourLimit();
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
    if (difficulty === "orta") return dailySolvedCount("kolay", dailyProgress) === 0;
    if (difficulty === "zor") return dailySolvedCount("orta", dailyProgress) === 0;
    return false;
  };

  const endlessOpen = devOpen || completed.zor;
  const campaignCheckpoint = checkpoint?.mode === "campaign" ? checkpoint : null;
  const campaignLabel = campaignCheckpoint
    ? `${t("common.continue")} (${t(`tier.${campaignCheckpoint.difficulty}` as TrKey)} ${Math.min(campaignCheckpoint.levelNo + 1, 100)})`
    : t("common.start");

  const startLevelFor = (difficulty: CampaignDifficulty): number =>
    campaignCheckpoint?.difficulty === difficulty ? campaignCheckpoint.levelNo : 0;

  // Günlük: kilitli zorluk seçiliyse görünümde Kolay'a düş.
  const activeDailyDiff: CampaignDifficulty = dailyLocked(dailyDiff) ? "kolay" : dailyDiff;
  const nextDailySlot = firstUnsolvedSlot(activeDailyDiff, dailyHour, dailyProgress);
  const dailySolvedTotal = dailyTotalSolved(dailyProgress);
  const dailyFirst = dailySolvedTotal === 0;
  const runDaily = (difficulty: CampaignDifficulty, slot: number) => {
    void run({
      mode: "daily",
      difficulty: DIFFICULTIES.findIndex((d) => d.id === difficulty) as 0 | 1 | 2,
      startLevel: slot,
      dailyHour,
      dailyFirst,
    });
  };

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
            wallet={<CoinButton variant="wallet" />}
            aside={
              <ThemePicker
                themes={[
                  { id: "casual", icon: "fish", label: "Casual" },
                  { id: "neon", icon: "bolt", label: "Neon" },
                ]}
                value={theme}
                onChange={(id) => {
                  const next = id as ShapetrisTheme;
                  setTheme(next);
                  writeTheme(next);
                }}
              />
            }
          />


          <div className="hub-modes">
            <IonCard>
              <IonCardTitle>{t("hub.campaign")}</IonCardTitle>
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
                <div className="hub-card__tiers">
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
                <p className="hub-card__progress">
                  {DIFFICULTIES.filter((d) => !locked(d.id))
                    .map((d) => `${t(`tier.${d.id}` as TrKey)} ${difficultyProgress(d.id)}/100`)
                    .join(" · ")}
                </p>
              </IonCardContent>
            </IonCard>

            <IonCard>
              <IonCardTitle>
                {t("hub.dailyPuzzle")} {dailySolvedTotal > 0 ? <Icon name="check" size={16} /> : ""}
              </IonCardTitle>
              <IonCardContent>
                <p className="hub-card__desc">
                  Saatlik seri: her saat yeni bir puzzle — o saate kadar olanlar açık,
                  herkes aynı seriyi görür.
                </p>
                <IonButton
                  expand="block"
                  disabled={busy || nextDailySlot === null}
                  onClick={() => {
                    if (nextDailySlot !== null) runDaily(activeDailyDiff, nextDailySlot);
                  }}
                >
                  {nextDailySlot === null
                    ? "Bugün tamam"
                    : `${t("common.continue")} (${t(`tier.${activeDailyDiff}` as TrKey)} ${nextDailySlot + 1}/${DAILY_SLOTS})`}
                </IonButton>
                <div className="hub-card__tiers">
                  {DIFFICULTIES.map((d) => {
                    const isLocked = dailyLocked(d.id);
                    return (
                      <IonButton
                        key={d.id}
                        size="small"
                        disabled={busy || isLocked}
                        className={d.id === activeDailyDiff ? "is-active" : undefined}
                        onClick={() => setDailyDiff(d.id)}
                      >
                        {t(`tier.${d.id}` as TrKey)} {dailySolvedCount(d.id, dailyProgress)}/{DAILY_SLOTS}
                        {isLocked ? <Icon name="lock" size={16} /> : ""}
                      </IonButton>
                    );
                  })}
                </div>
                <div className="daily-slots">
                  {Array.from({ length: DAILY_SLOTS }, (_, h) => {
                    const locked = h > dailyHour;
                    const solved = dailyProgress.solved[activeDailyDiff].includes(h);
                    const label = String(h).padStart(2, "0");
                    return (
                      <button
                        key={h}
                        type="button"
                        className={`daily-slot${solved ? " is-solved" : ""}${locked ? " is-locked" : ""}`}
                        disabled={busy || locked}
                        aria-label={
                          solved
                            ? `${label}:00 — çözüldü`
                            : locked
                              ? `${label}:00 — kilitli`
                              : `${label}:00 — oyna`
                        }
                        onClick={() => runDaily(activeDailyDiff, h)}
                      >
                        {solved ? "✓" : label}
                      </button>
                    );
                  })}
                </div>
                <p className="hub-card__progress">
                  {DIFFICULTIES.map(
                    (d) =>
                      `${t(`tier.${d.id}` as TrKey)} ${dailySolvedCount(d.id, dailyProgress)}/${DAILY_SLOTS}`,
                  ).join(" · ")}
                </p>
              </IonCardContent>
            </IonCard>

            <IonCard>
              <IonCardTitle>
                Sonsuz Mod {endlessOpen ? "" : <Icon name="lock" size={16} />}
              </IonCardTitle>
              <IonCardContent>
                <p className="hub-card__desc">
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
                <div className="hub-card__tiers">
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
