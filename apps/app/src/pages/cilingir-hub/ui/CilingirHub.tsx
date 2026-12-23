/**
 * CilingirHub — SözKilit giriş ekranı: 3 mod (Anahtar/Bilmece/Turbo) × 3 kademe,
 * Kolay→Orta→Zor kilidi + dev bypass, checkpoint "Devam Et", coin.
 * Mod kartı kalıbı diğer hub'larla ortak (ANA-EKRAN FR-4.7).
 */
import {
  IonAlert,
  IonButton,
  IonCard,
  IonCardContent,
  IonCardTitle,
  IonContent,
  IonPage,
} from "@ionic/react";
import { useState } from "react";
import type { CilingirMode, CilingirTier } from "@bulmacanya/games/cilingir";
import { HINT_COSTS } from "@bulmacanya/games/cilingir/hints";
import {
  levelsDone,
  readProgress,
  resumePoint,
  tierUnlocked,
  writeCheckpoint,
} from "../lib/progress";
import { GameHero, Icon, ThemePicker } from "../../../shared/ui";
import { t, type TrKey } from "../../../shared/lib";
import { CoinButton } from "../../../features/purchases";
import { coinHintHost, devLocksBypassed, setActiveModule } from "../../../features/game-shell";
import { loadSettings } from "../../../features/settings";

const hintHost = coinHintHost(HINT_COSTS);

const MODES: Array<{ id: CilingirMode; name: string; desc: string }> = [
  {
    id: "anahtar",
    name: "Anahtar",
    desc: "Hedef kelime açık — halkaları çevirip harfleri sırayla pencereye getir.",
  },
  {
    id: "bilmece",
    name: "Bilmece",
    desc: "Kategori + uzunluk verilir, kelime gizli — geçerli kelimeyi sen bul.",
  },
  {
    id: "turbo",
    name: "Turbo",
    desc: "90 saniye — hızlı çevir, kilidi süre bitmeden aç.",
  },
];

const TIERS: Array<{ id: CilingirTier; name: string }> = [
  { id: "kolay", name: "Kolay" },
  { id: "orta", name: "Orta" },
  { id: "zor", name: "Zor" },
  { id: "uzman", name: "Uzman" },
];

const TIER_NAME: Record<CilingirTier, string> = {
  kolay: "Kolay",
  orta: "Orta",
  zor: "Zor",
  uzman: "Uzman",
};

function scrollToTop(): void {
  window.scrollTo(0, 0);
  const content = document.querySelector("ion-content") as unknown as {
    scrollToTop?: (duration?: number) => Promise<void>;
  } | null;
  content?.scrollToTop?.(0);
}

async function launch(
  mode: CilingirMode,
  tier: CilingirTier,
  levelNo: number,
): Promise<void> {
  const { CilingirModule } = await import("@bulmacanya/games/cilingir");
  const module = new CilingirModule({
    mode,
    tier,
    levelNo,
    hintHost,
    language: loadSettings().lang,
  });
  module.on("saveRequested", (payload) => writeCheckpoint(payload.payload));
  setActiveModule(module);
  await module.init();
  await module.start();
}

export function CilingirHub({ onBack }: { onBack: () => void }) {
  const [busy, setBusy] = useState(false);
  const [warn, setWarn] = useState<{
    mode: CilingirMode;
    tier: CilingirTier;
    levelNo: number;
  } | null>(null);
  const progress = readProgress();
  const devOpen = devLocksBypassed();

  const runNow = async (
    mode: CilingirMode,
    tier: CilingirTier,
    levelNo: number,
  ) => {
    if (busy) return;
    setBusy(true);
    try {
      scrollToTop();
      await launch(mode, tier, levelNo);
    } finally {
      setBusy(false);
    }
  };

  /** Uzman 7-8 harf küçük ekranda zor okunur — önce onay (UX beklentisi). */
  const run = (mode: CilingirMode, tier: CilingirTier, levelNo: number) => {
    if (tier === "uzman") {
      setWarn({ mode, tier, levelNo });
      return;
    }
    void runNow(mode, tier, levelNo);
  };

  const locked = (mode: CilingirMode, tier: CilingirTier): boolean =>
    !devOpen && !tierUnlocked(mode, tier, progress);

  return (
    <IonPage>
      <IonContent className="cilingir-hub">
        <div className="bc-container">
          <GameHero
            icon="lock"
            title="SözKilit"
            description={t("games.cilingir.description")}
            onBack={onBack}
            wallet={<CoinButton variant="wallet" />}
            aside={<ThemePicker hidden />}
            onHowTo={() => run("anahtar", "kolay", 0)}
          />


          <div className="hub-modes">
            {MODES.map((m) => {
              const rp = resumePoint(m.id);
              const fresh = rp.tier === "kolay" && rp.levelNo === 0;
              return (
                <IonCard key={m.id}>
                  <IonCardTitle>{t(`mode.cilingir.${m.id}.name` as TrKey)}</IonCardTitle>
                  <IonCardContent>
                    <p className="hub-card__desc">{t(`mode.cilingir.${m.id}.desc` as TrKey)}</p>
                    <IonButton
                      expand="block"
                      disabled={busy}
                      onClick={() => run(m.id, rp.tier, rp.levelNo)}
                    >
                      {fresh
                        ? t("common.start")
                        : `${t("common.continue")} (${t(`tier.${rp.tier}` as TrKey)} ${rp.levelNo + 1})`}
                    </IonButton>
                    <div className="hub-card__tiers">
                      {TIERS.map((tier) => {
                        const isLocked = locked(m.id, tier.id);
                        return (
                          <IonButton
                            key={tier.id}
                            size="small"
                            disabled={busy || isLocked}
                            onClick={() => run(m.id, tier.id, 0)}
                          >
                            {t(`tier.${tier.id}` as TrKey)}
                            {isLocked ? <Icon name="lock" size={16} /> : ""}
                          </IonButton>
                        );
                      })}
                    </div>
                    <p className="hub-card__progress">
                      {TIERS.filter((t) => !locked(m.id, t.id))
                        .map((tier) => `${t(`tier.${tier.id}` as TrKey)} ${levelsDone(m.id, tier.id, progress)}`)
                        .join(" · ")}
                    </p>
                  </IonCardContent>
                </IonCard>
              );
            })}
          </div>

          <IonAlert
            isOpen={warn !== null}
            onDidDismiss={() => setWarn(null)}
            header={t("hub.expertAlertTitle")}
            message={t("hub.expertAlertMessage")}
            buttons={[
              { text: t("common.cancel"), role: "cancel" },
              {
                text: t("common.continue"),
                role: "confirm",
                handler: () => {
                  const pending = warn;
                  setWarn(null);
                  if (pending !== null) {
                    void runNow(pending.mode, pending.tier, pending.levelNo);
                  }
                },
              },
            ]}
          />
        </div>
      </IonContent>
    </IonPage>
  );
}
