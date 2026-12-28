/**
 * TetroSlotHub — TetroSlot giriş ekranı (SPEC UC-4): 3 mod (Silüet / Sayım /
 * Sıra) × 3 kademe, kilit zinciri, ders, devam. DilliDüdük'ten farkı: dil
 * seçimi yok — makara adayları parça varyantıdır.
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
import type { TetroMode, TetroTier } from "@bulmacanya/games/tetro-slot";
import { HINT_COSTS } from "@bulmacanya/games/tetro-slot/hints";
import type { IconName } from "@bulmacanya/ui";
import {
  levelsDone,
  readProgress,
  resumePoint,
  setTutorialDone,
  tierUnlocked,
  tutorialDone,
  writeCheckpoint,
} from "../lib/progress";
import { GameHero, Icon, ThemePicker } from "../../../shared/ui";
import { t, type TrKey } from "../../../shared/lib";
import {
  SKILL_LABEL_KEYS,
  rewardLocked,
  rewardSkillForGame,
} from "../../../entities/skill";
import { useProfile } from "../../../entities/profile";
import { CoinButton } from "../../../features/purchases";
import {
  coinHintHost,
  devLocksBypassed,
  setActiveModule,
  unlockAllGames,
} from "../../../features/game-shell";

/** İpucu coin ile: tek tür `ipucu` 1 coin. */
const hintHost = coinHintHost(HINT_COSTS);

const MODES: Array<{ id: TetroMode; icon: IconName }> = [
  { id: "siluet", icon: "tetromino" },
  { id: "sayim", icon: "calculator" },
  { id: "sira", icon: "flag" },
];

const TIERS: readonly TetroTier[] = ["kolay", "orta", "zor"];

function scrollToTop(): void {
  window.scrollTo(0, 0);
  const content = document.querySelector("ion-content") as unknown as {
    scrollToTop?: (duration?: number) => Promise<void>;
  } | null;
  content?.scrollToTop?.(0);
}

async function launch(
  mode: TetroMode,
  tier: TetroTier,
  levelNo: number,
  tutorial: boolean,
): Promise<void> {
  const { TetroSlotModule } = await import("@bulmacanya/games/tetro-slot");
  const module = new TetroSlotModule({
    mode,
    tier,
    levelNo,
    hintHost,
    tutorial,
    onTutorialDone: () => setTutorialDone(mode),
  });
  module.on("saveRequested", (payload) => writeCheckpoint(payload.payload));
  setActiveModule(module);
  await module.init();
  await module.start();
}

export function TetroSlotHub({ onBack }: { onBack: () => void }) {
  const [busy, setBusy] = useState(false);
  const progress = readProgress();
  const devOpen = devLocksBypassed();
  const profile = useProfile();

  // Ödül oyunu: dikkat eşiğinin altında → disabled tema (test/prod aynı);
  // unlockAllGames() test flag'i yalnız işlevi açar (test'te girilebilir).
  const rewardSkill = rewardSkillForGame("tetro-slot");
  const rewardLock = rewardLocked("tetro-slot", profile.skills);
  const bypass = unlockAllGames();
  const rewardBlocked = rewardLock && !bypass;
  const rewardNote =
    rewardSkill === null
      ? ""
      : t("reward.lockNote").replace(
          "{skill}",
          t(SKILL_LABEL_KEYS[rewardSkill]),
        );

  const run = async (
    mode: TetroMode,
    tier: TetroTier,
    levelNo: number,
    tutorial = !tutorialDone(mode),
  ) => {
    if (busy) return;
    // Prod geçidi: ödül kilitliyse oyuna girilmez (how-to dâhil).
    if (rewardBlocked) return;
    setBusy(true);
    try {
      scrollToTop();
      await launch(mode, tier, levelNo, tutorial);
    } finally {
      setBusy(false);
    }
  };

  const tierLocked = (mode: TetroMode, tier: TetroTier): boolean =>
    !devOpen && !tierUnlocked(mode, tier, progress);

  return (
    <IonPage>
      <IonContent className="tetro-slot-hub">
        <div className="bc-container">
          <GameHero
            icon="kasa-kolu"
            title={t("games.tetro-slot.title")}
            description={t("games.tetro-slot.description")}
            onBack={onBack}
            wallet={<CoinButton variant="wallet" />}
            aside={<ThemePicker hidden />}
            onHowTo={() => void run("siluet", "kolay", 0, true)}
          />

          <div className="hub-modes">
            {MODES.map((mode) => {
              const rp = resumePoint(mode.id);
              const fresh = rp.tier === "kolay" && rp.levelNo === 0;
              return (
                <IonCard key={mode.id}>
                  <IonCardTitle>
                    <Icon name={mode.icon} size={20} />{" "}
                    {t(`mode.tetro-slot.${mode.id}.name` as TrKey)}
                  </IonCardTitle>
                  <IonCardContent>
                    <p className="hub-card__desc">
                      {t(`mode.tetro-slot.${mode.id}.desc` as TrKey)}
                    </p>
                    <IonButton
                      expand="block"
                      className={rewardLock ? "hub-btn--reward-locked" : ""}
                      disabled={busy || rewardBlocked}
                      onClick={() => void run(mode.id, rp.tier, rp.levelNo)}
                    >
                      {rewardLock
                        ? rewardNote
                        : fresh
                          ? t("common.start")
                          : `${t("common.continue")} (${t(`tier.${rp.tier}` as TrKey)} ${rp.levelNo + 1})`}
                    </IonButton>
                    <div className="hub-card__tiers">
                      {TIERS.map((tier) => {
                        const chainLocked = tierLocked(mode.id, tier);
                        return (
                          <IonButton
                            key={tier}
                            size="small"
                            className={rewardLock ? "hub-btn--reward-locked" : ""}
                            // Zincir kilidi daima işlevsel; ödül kilidini
                            // yalnız test flag'i (bypass) açar.
                            disabled={busy || chainLocked || (rewardLock && !bypass)}
                            onClick={() => void run(mode.id, tier, 0)}
                          >
                            {t(`tier.${tier}` as TrKey)}
                            {chainLocked || rewardLock ? (
                              <Icon name="lock" size={16} />
                            ) : (
                              ""
                            )}
                          </IonButton>
                        );
                      })}
                    </div>
                    <p className="hub-card__progress">
                      {TIERS.filter(
                        (tier) => rewardLock || !tierLocked(mode.id, tier),
                      )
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
          </div>
        </div>
      </IonContent>
    </IonPage>
  );
}