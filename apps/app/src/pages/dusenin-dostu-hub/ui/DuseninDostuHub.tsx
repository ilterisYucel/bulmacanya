/**
 * DuseninDostuHub — Düşenin Dostu giriş ekranı: 3 mod kartı (Sonsuz/Zaman/Günlük)
 * + her modun kendi zorluk butonları + ders. TÜRKÇE.
 * 2026-11-29: Rota Bulmacası kaldırıldı (ip kotası iptal); kademe kilitleri yok.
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
import type {
  DuseninDostuHintHost,
  Difficulty,
  GameMode,
} from "@bulmacanya/games/dusenin-dostu";
import { HINT_COSTS } from "@bulmacanya/games/dusenin-dostu/hints";
import { CORE } from "@bulmacanya/games/dusenin-dostu";
import {
  dailyDone,
  recordSave,
  setTutorialDone,
  tierLocked,
  tutorialDone,
} from "../lib/progress";
import type { IconName } from "@bulmacanya/ui";
import { setActiveModule, coinHintHost } from "../../../features/game-shell";
import { CoinButton } from "../../../features/purchases";
import { GameHero, Icon, ThemePicker } from "../../../shared/ui";
import { t, type TrKey } from "../../../shared/lib";
import { loadSettings } from "../../../features/settings";

// shortcut: shell ipucu ekonomisi FAZ-1'de; şimdilik ipucu onayı her zaman verilir.
const hintHost: DuseninDostuHintHost = coinHintHost(HINT_COSTS);

const TIERS: Array<{ id: Difficulty; name: string }> = [
  { id: "kolay", name: "Kolay" },
  { id: "orta", name: "Orta" },
  { id: "zor", name: "Zor" },
];

const MODES: Array<{ id: GameMode; name: string; desc: string; icon: IconName }> = [
  { id: "endless", name: "Sonsuz Tırmanış", desc: "Katlar hızlanır; 404. kata ulaşan efsane olur", icon: "climber" },
  { id: "time", name: "Zamana Karşı", desc: "60 saniyede en çok katı tırman", icon: "timer" },
  { id: "daily", name: "Günlük Kule", desc: "Herkes aynı kule — günde bir deneme", icon: "calendar" },
];

/** Ionic scroll transform'u fixed konumlandırmayı bozar (game7 deseni). */
function scrollToTop(): void {
  window.scrollTo(0, 0);
  const content = document.querySelector("ion-content") as unknown as {
    scrollToTop?: (duration?: number) => Promise<void>;
  } | null;
  content?.scrollToTop?.(0);
}

async function launch(
  mode: GameMode,
  difficulty: Difficulty,
  tutorial: boolean,
): Promise<void> {
  const { DuseninDostuModule } = await import("@bulmacanya/games/dusenin-dostu");
  const module = new DuseninDostuModule({
    hintHost,
    soundEnabled: loadSettings().sound,
    mode,
    difficulty,
    tutorial,
    onTutorialDone: () => setTutorialDone(),
  });
  module.on("saveRequested", (payload) => recordSave(payload.payload));
  setActiveModule(module);
  await module.init();
  await module.start();
}

export function DuseninDostuHub({ onBack }: { onBack: () => void }) {
  const [busy, setBusy] = useState(false);
  const done = dailyDone();

  const run = async (mode: GameMode, tier: Difficulty, tutorial: boolean) => {
    if (busy) return;
    setBusy(true);
    try {
      scrollToTop();
      await launch(mode, tier, tutorial);
    } finally {
      setBusy(false);
    }
  };

  const ctaLabel = (mode: GameMode): string =>
    mode === "daily" && done ? t("hub.todayDone") : t("common.start");

  return (
    <IonPage>
      <IonContent>
        <div className="bc-container">
          <GameHero
            icon="climber"
            title="Düşenin Dostu"
            description={t("games.dusenin-dostu.description")}
            onBack={onBack}
            wallet={<CoinButton variant="wallet" />}
            aside={<ThemePicker hidden />}
            onHowTo={() => void run("endless", "kolay", true)}
          />


          <div className="hub-modes">
            {MODES.filter((m) => !CORE.endlessOnly || m.id === "endless").map((m) => {
              const modeDone = m.id === "daily" && done;
              return (
                <IonCard key={m.id}>
                  <IonCardTitle>
                    <Icon name={m.icon} size={20} /> {t(`mode.dusenin.${m.id}.name` as TrKey)}
                  </IonCardTitle>
                  <IonCardContent>
                    <p className="hub-card__desc">{t(`mode.dusenin.${m.id}.desc` as TrKey)}</p>
                    <IonButton
                      expand="block"
                      disabled={busy || modeDone}
                      onClick={() => void run(m.id, "kolay", !tutorialDone())}
                    >
                      {ctaLabel(m.id)}
                    </IonButton>
                    <div className="hub-card__tiers">
                      {TIERS.map((tier) => {
                        const locked = tierLocked(m.id, tier.id);
                        return (
                          <IonButton
                            key={tier.id}
                            size="small"
                            disabled={busy || modeDone || locked}
                            onClick={() => void run(m.id, tier.id, !tutorialDone())}
                          >
                            {t(`tier.${tier.id}` as TrKey)}
                            {locked ? <Icon name="lock" size={16} /> : ""}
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
