/**
 * DenklemKurduHub — DenklemKurdu giriş ekranı (SPEC UC-1/UC-4):
 * mod kartları (Kelime Avı / İşlem Serisi) + kademe kilit zinciri + günlük
 * denklem kartı (TetroVizyon K36 deseni: 24 saat yuvası, saat/zorluk kilitleri).
 */
import {
  IonButton,
  IonCard,
  IonCardContent,
  IonCardTitle,
  IonContent,
  IonPage,
} from "@ionic/react";
import { useState } from "react";
import type { KurduMode, KurduTier } from "@bulmacanya/games/denklem-kurdu";
import { HINT_COSTS } from "@bulmacanya/games/denklem-kurdu/hints";
import type { IconName } from "@bulmacanya/ui";
import {
  DAILY_SLOTS,
  dailySolvedCount,
  dailyTierUnlocked,
  dailyTotalSolved,
  firstUnsolvedSlot,
  levelsDone,
  readDailyHourLimit,
  readDailyProgress,
  readProgress,
  resumePoint,
  setTutorialDone,
  tierUnlocked,
  tutorialDone,
  writeCheckpoint,
} from "../lib/progress";
import { GameHero, Icon, ThemePicker } from "../../../shared/ui";
import { t, type TrKey } from "../../../shared/lib";
import { CoinButton } from "../../../features/purchases";
import { loadSettings } from "../../../features/settings";
import {
  coinHintHost,
  devLocksBypassed,
  setActiveModule,
} from "../../../features/game-shell";

/** İpucu coin ile: tek tür `ipucu` 1 coin (K9). */
const hintHost = coinHintHost(HINT_COSTS);

const MODES: Array<{ id: Exclude<KurduMode, "gunluk">; icon: IconName }> = [
  { id: "kelime-avi", icon: "book" },
  { id: "islem-serisi", icon: "calculator" },
];

const TIERS: readonly KurduTier[] = ["kolay", "orta", "zor"];

function scrollToTop(): void {
  window.scrollTo(0, 0);
  const content = document.querySelector("ion-content") as unknown as {
    scrollToTop?: (duration?: number) => Promise<void>;
  } | null;
  content?.scrollToTop?.(0);
}

async function launch(
  mode: KurduMode,
  tier: KurduTier,
  levelNo: number,
  tutorial: boolean,
  dailyHourLimit?: number,
): Promise<void> {
  const { DenklemKurduModule } = await import("@bulmacanya/games/denklem-kurdu");
  const module = new DenklemKurduModule({
    mode,
    tier,
    levelNo,
    language: loadSettings().lang,
    hintHost,
    tutorial,
    dailyHourLimit,
    onTutorialDone: () => setTutorialDone(mode),
  });
  module.on("saveRequested", (payload) => writeCheckpoint(payload.payload));
  setActiveModule(module);
  await module.init();
  await module.start();
}

export function DenklemKurduHub({ onBack }: { onBack: () => void }) {
  const [busy, setBusy] = useState(false);
  const [dailyTier, setDailyTier] = useState<KurduTier>("kolay");
  const progress = readProgress();
  const dailyProgress = readDailyProgress();
  const dailyHour = readDailyHourLimit();
  const devOpen = devLocksBypassed();

  const run = async (
    mode: KurduMode,
    tier: KurduTier,
    levelNo: number,
    tutorial = !tutorialDone(mode),
    dailyHourLimit?: number,
  ) => {
    if (busy) return;
    setBusy(true);
    try {
      scrollToTop();
      await launch(mode, tier, levelNo, tutorial, dailyHourLimit);
    } finally {
      setBusy(false);
    }
  };

  const locked = (mode: KurduMode, tier: KurduTier): boolean =>
    !devOpen && !tierUnlocked(mode, tier, progress);

  const dailyLocked = (tier: KurduTier): boolean =>
    !devOpen && !dailyTierUnlocked(tier, dailyProgress);

  const activeDailyTier: KurduTier = dailyLocked(dailyTier) ? "kolay" : dailyTier;
  const nextDailySlot = firstUnsolvedSlot(activeDailyTier, dailyHour, dailyProgress);
  const dailySolvedTotal = dailyTotalSolved(dailyProgress);

  const runDaily = (tier: KurduTier, slot: number) => {
    void run("gunluk", tier, slot, !tutorialDone("gunluk"), dailyHour);
  };

  return (
    <IonPage>
      <IonContent className="denklem-kurdu-hub">
        <div className="bc-container">
          <GameHero
            icon="wolf"
            title={t("games.denklem-kurdu.title")}
            description={t("games.denklem-kurdu.description")}
            onBack={onBack}
            wallet={<CoinButton variant="wallet" />}
            aside={<ThemePicker hidden />}
            onHowTo={() => void run("kelime-avi", "kolay", 0, true)}
          />

          <div className="hub-modes">
            {MODES.map((mode) => {
              const rp = resumePoint(mode.id);
              const fresh = rp.tier === "kolay" && rp.levelNo === 0;
              return (
                <IonCard key={mode.id}>
                  <IonCardTitle>
                    <Icon name={mode.icon} size={20} />{" "}
                    {t(`mode.denklem-kurdu.${mode.id}.name` as TrKey)}
                  </IonCardTitle>
                  <IonCardContent>
                    <p className="hub-card__desc">
                      {t(`mode.denklem-kurdu.${mode.id}.desc` as TrKey)}
                    </p>
                    <IonButton
                      expand="block"
                      disabled={busy}
                      onClick={() => void run(mode.id, rp.tier, rp.levelNo)}
                    >
                      {fresh
                        ? t("common.start")
                        : `${t("common.continue")} (${t(`tier.${rp.tier}` as TrKey)} ${rp.levelNo + 1})`}
                    </IonButton>
                    <div className="hub-card__tiers">
                      {TIERS.map((tier) => {
                        const isLocked = locked(mode.id, tier);
                        return (
                          <IonButton
                            key={tier}
                            size="small"
                            disabled={busy || isLocked}
                            onClick={() => void run(mode.id, tier, 0)}
                          >
                            {t(`tier.${tier}` as TrKey)}
                            {isLocked ? <Icon name="lock" size={16} /> : ""}
                          </IonButton>
                        );
                      })}
                    </div>
                    <p className="hub-card__progress">
                      {TIERS.filter((tier) => !locked(mode.id, tier))
                        .map(
                          (tier) =>
                            `${t(`tier.${tier}` as TrKey)} ${levelsDone(mode.id, tier, progress)}`,
                        )
                        .join(" · ")}
                    </p>
                  </IonCardContent>
                </IonCard>
              );
            })}

            <IonCard>
              <IonCardTitle>
                <Icon name="calendar" size={20} />{" "}
                {t("mode.denklem-kurdu.gunluk.name" as TrKey)}{" "}
                {dailySolvedTotal > 0 ? <Icon name="check" size={16} /> : ""}
              </IonCardTitle>
              <IonCardContent>
                <p className="hub-card__desc">
                  {t("mode.denklem-kurdu.gunluk.desc" as TrKey)}
                </p>
                <IonButton
                  expand="block"
                  disabled={busy || nextDailySlot === null}
                  onClick={() => {
                    if (nextDailySlot !== null) runDaily(activeDailyTier, nextDailySlot);
                  }}
                >
                  {nextDailySlot === null
                    ? t("hub.todayDone")
                    : `${t("common.continue")} (${t(`tier.${activeDailyTier}` as TrKey)} ${nextDailySlot + 1}/${DAILY_SLOTS})`}
                </IonButton>
                <div className="hub-card__tiers">
                  {TIERS.map((tier) => {
                    const isLocked = dailyLocked(tier);
                    return (
                      <IonButton
                        key={tier}
                        size="small"
                        disabled={busy || isLocked}
                        className={tier === activeDailyTier ? "is-active" : undefined}
                        onClick={() => setDailyTier(tier)}
                      >
                        {t(`tier.${tier}` as TrKey)}{" "}
                        {dailySolvedCount(tier, dailyProgress)}/{DAILY_SLOTS}
                        {isLocked ? <Icon name="lock" size={16} /> : ""}
                      </IonButton>
                    );
                  })}
                </div>
                <div className="daily-slots">
                  {Array.from({ length: DAILY_SLOTS }, (_, h) => {
                    const isLocked = h > dailyHour;
                    const solved = dailyProgress.solved[activeDailyTier].includes(h);
                    const label = String(h).padStart(2, "0");
                    return (
                      <button
                        key={h}
                        type="button"
                        className={`daily-slot${solved ? " is-solved" : ""}${isLocked ? " is-locked" : ""}`}
                        data-dk-slot={h}
                        disabled={busy || isLocked}
                        aria-label={
                          solved
                            ? `${label}:00 — çözüldü`
                            : isLocked
                              ? `${label}:00 — kilitli`
                              : `${label}:00 — oyna`
                        }
                        onClick={() => runDaily(activeDailyTier, h)}
                      >
                        {solved ? "✓" : label}
                      </button>
                    );
                  })}
                </div>
              </IonCardContent>
            </IonCard>
          </div>
        </div>
      </IonContent>
    </IonPage>
  );
}
