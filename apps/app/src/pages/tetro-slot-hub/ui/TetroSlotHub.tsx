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
import { useState, type CSSProperties } from "react";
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
  SKILL_MAX,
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
  const [pulsing, setPulsing] = useState(false);
  const progress = readProgress();
  const devOpen = devLocksBypassed();
  const profile = useProfile();

  // Ödül oyunu: dikkat eşiğinin altında → canlı kilit dili (test/prod aynı):
  // progress CTA + 🔒 skill x/100 rozeti + alt ipucu satırı. Kilitli buton
  // aria-disabled; tıklama sessiz kalmaz (shake + ipucu vurgusu).
  // unlockAllGames() test flag'i yalnız işlevi açar (test'te girilebilir).
  const rewardSkill = rewardSkillForGame("tetro-slot");
  const rewardLock = rewardLocked("tetro-slot", profile.skills);
  const bypass = unlockAllGames();
  const rewardBlocked = rewardLock && !bypass;
  const rewardValue =
    rewardSkill === null
      ? 0
      : Math.min(SKILL_MAX, profile.skills[rewardSkill] ?? 0);
  const skillLabel =
    rewardSkill === null ? "" : t(SKILL_LABEL_KEYS[rewardSkill]);
  const rewardLabel =
    rewardSkill === null
      ? ""
      : t("reward.lockProgress")
          .replace("{skill}", skillLabel)
          .replace("{value}", String(rewardValue));
  const rewardNote =
    rewardSkill === null
      ? ""
      : t("reward.lockNote").replace("{skill}", skillLabel);

  // Kilitli kontrole dokunuş: buton/chip sarsılır + ipucu satırı vurgulanır.
  const triggerPulse = (): void => {
    setPulsing(true);
    window.setTimeout(() => setPulsing(false), 600);
  };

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
                    {rewardLock ? (
                      <div className="reward-cta">
                        <IonButton
                          expand="block"
                          className={`reward-cta__btn${pulsing ? " is-shake" : ""}`}
                          aria-disabled="true"
                          data-reward-cta
                          data-reward-locked="true"
                          onClick={() => {
                            // Sessiz ölü buton yok: prod'da sarsıntı + ipucu
                            // vurgusu; test flag'i açıkken aynı görünümle girilir.
                            if (rewardBlocked) triggerPulse();
                            else void run(mode.id, rp.tier, rp.levelNo);
                          }}
                        >
                          <span
                            className="reward-cta__fill"
                            style={
                              {
                                "--reward-fill": `${rewardValue}%`,
                              } as CSSProperties
                            }
                          />
                          <span className="reward-cta__label">
                            <Icon name="lock" size={16} />
                            {rewardLabel}
                          </span>
                        </IonButton>
                        <p
                          className={`reward-cta__note${pulsing ? " is-flash" : ""}`}
                          data-reward-note
                        >
                          {rewardNote}
                        </p>
                      </div>
                    ) : (
                      <IonButton
                        expand="block"
                        disabled={busy}
                        onClick={() => void run(mode.id, rp.tier, rp.levelNo)}
                      >
                        {fresh
                          ? t("common.start")
                          : `${t("common.continue")} (${t(`tier.${rp.tier}` as TrKey)} ${rp.levelNo + 1})`}
                      </IonButton>
                    )}
                    <div className="hub-card__tiers">
                      {TIERS.map((tier) => {
                        const chainLocked = tierLocked(mode.id, tier);
                        // Canlı kilit dili: zincir kilidi VEYA ödül kilidi
                        // (flag kapalıyken). Kilitli çip de sarsıntı verir.
                        const chipLocked = chainLocked || rewardBlocked;
                        return (
                          <IonButton
                            key={tier}
                            size="small"
                            className={`hub-tier-chip${chipLocked ? " is-locked" : ""}${pulsing ? " is-shake" : ""}`}
                            aria-disabled={chipLocked ? "true" : undefined}
                            data-reward-locked={chipLocked ? "true" : undefined}
                            disabled={busy}
                            onClick={() => {
                              if (chipLocked) triggerPulse();
                              else void run(mode.id, tier, 0);
                            }}
                          >
                            {t(`tier.${tier}` as TrKey)}
                            <span className="hub-tier-count">
                              {levelsDone(mode.id, tier, progress)}
                            </span>
                            {chipLocked ? <Icon name="lock" size={16} /> : ""}
                          </IonButton>
                        );
                      })}
                    </div>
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