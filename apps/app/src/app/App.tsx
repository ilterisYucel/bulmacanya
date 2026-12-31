import { IonApp, IonContent, IonPage } from "@ionic/react";
import { useEffect, useState, useSyncExternalStore } from "react";
import {
  coinHintHost,
  getSessionVersion,
  pauseActiveModule,
  registerGame,
  resumeActiveModule,
  subscribeSession,
} from "../features/game-shell";
import {
  closeCoinShop,
  CoinShopModal,
  isCoinShopOpen,
  openCoinShop,
  subscribeCoinShop,
} from "../features/purchases";
import { setCoinShopBridge } from "@bulmacanya/games/shop-bridge";
import { loadProfile, subscribeProfile } from "../entities/profile";
import { useSettings } from "../features/settings";
import type { GameId } from "../entities/game";
import { HomePage } from "../pages/home";
import { ShapetrisHub } from "../pages/shapetris-hub";
import { Game7Hub } from "../pages/game7-hub";
import { DuseninDostuHub } from "../pages/dusenin-dostu-hub";
import { IsinciHub } from "../pages/isinci-hub";
import { CilingirHub } from "../pages/cilingir-hub";
import { DesenCarkiHub } from "../pages/desen-carki-hub";
import { EzberciHub } from "../pages/ezberci-hub";
import { TasUstasiHub } from "../pages/tas-ustasi-hub";
import { DenkilitHub } from "../pages/denkilit-hub";
import { DenklemKurduHub } from "../pages/denklem-kurdu-hub";
import { DilliDudukHub } from "../pages/dilliduduk-hub";
import { TetroSlotHub } from "../pages/tetro-slot-hub";
import { RoboKodHub } from "../pages/robo-kod-hub";
import type { ShapetrisHintHost } from "@bulmacanya/games/shapetris";
import type { Game7HintHost } from "@bulmacanya/games/game7";
import type { DuseninDostuHintHost } from "@bulmacanya/games/dusenin-dostu";
import type { EzberHintHost } from "@bulmacanya/games/ezberci";
import { HINT_COSTS as ISINCI_HINT_COSTS } from "@bulmacanya/games/isinci/hints";
import { HINT_COSTS as EZBER_HINT_COSTS } from "@bulmacanya/games/ezberci/hints";
import { HINT_COSTS as TAS_USTASI_HINT_COSTS } from "@bulmacanya/games/tas-ustasi/hints";
import { HINT_COSTS as DENKILIT_HINT_COSTS } from "@bulmacanya/games/denkilit/hints";
import { HINT_COSTS as DENKLEM_KURDU_HINT_COSTS } from "@bulmacanya/games/denklem-kurdu/hints";
import { HINT_COSTS as DILLIDUDUK_HINT_COSTS } from "@bulmacanya/games/dilliduduk/hints";
import { HINT_COSTS as TETRO_SLOT_HINT_COSTS } from "@bulmacanya/games/tetro-slot/hints";
import { HINT_COSTS as ROBO_KOD_HINT_COSTS } from "@bulmacanya/games/robo-kod/hints";
import { HINT_COSTS as SHAPETRIS_HINT_COSTS } from "@bulmacanya/games/shapetris/hints";
import { HINT_COSTS as GAME7_HINT_COSTS } from "@bulmacanya/games/game7/hints";
import { HINT_COSTS as DUSENIN_HINT_COSTS } from "@bulmacanya/games/dusenin-dostu/hints";
import { ThemeProvider } from "./providers/ThemeProvider";

// Faz 0: mock modül lazy kaydı — gerçek oyunlar Faz 1'de apps/games'ten gelir.
registerGame("mock", async () => {
  const { MockGame } = await import("../features/mock-game");
  return { default: new MockGame() };
});

// shortcut: shell ipucu ekonomisi (coin/reklam kararı) FAZ-1'de geliyor;
//           şimdilik ipucu onayı her zaman verilir.
const shapetrisHintHost: ShapetrisHintHost = coinHintHost(SHAPETRIS_HINT_COSTS);
const game7HintHost: Game7HintHost = coinHintHost(GAME7_HINT_COSTS);
const duseninDostuHintHost: DuseninDostuHintHost = coinHintHost(DUSENIN_HINT_COSTS);
// YolGezer ipuçları coin ile (Labirent sınıfı: tuzak 1 / rota 2).
const isinciHintHost = coinHintHost(ISINCI_HINT_COSTS);
// Ezberci ipuçları coin ile (Hafıza: gözetle 1 / sis 2 / süre 2).
const ezberciHintHost: EzberHintHost = coinHintHost(EZBER_HINT_COSTS);
// TaşUstası ipucu coin ile: Çifti Göster 1 coin (K9).
const tasUstasiHintHost = coinHintHost(TAS_USTASI_HINT_COSTS);
// Denkilit ipucu coin ile: Halka Göster 1 coin (K7).
const denkilitHintHost = coinHintHost(DENKILIT_HINT_COSTS);
// DenklemKurdu ipucu coin ile: İpucu 1 coin (K9).
const denklemKurduHintHost = coinHintHost(DENKLEM_KURDU_HINT_COSTS);
// DilliDüdük ipucu coin ile: Eşini Göster 1 coin (K10).
const dillidudukHintHost = coinHintHost(DILLIDUDUK_HINT_COSTS);
// TetroSlot ipucu coin ile: Parçayı Göster 1 coin (K14).
const tetroSlotHintHost = coinHintHost(TETRO_SLOT_HINT_COSTS);
// RoboKod ipucu coin ile: Adım Göster 2 coin (K11).
const roboKodHintHost = coinHintHost(ROBO_KOD_HINT_COSTS);

// Faz 1: Shapetris — apps/games paketinden lazy yüklenir (FR-4.2).
registerGame("shapetris", async () => {
  const { ShapetrisModule } = await import("@bulmacanya/games/shapetris");
  return { default: new ShapetrisModule({ difficulty: 0, hintHost: shapetrisHintHost }) };
});

// Faz 1: HarfGüder (game7) — apps/games paketinden lazy yüklenir.
registerGame("game7", async () => {
  const { Game7Module } = await import("@bulmacanya/games/game7");
  return { default: new Game7Module({ hintHost: game7HintHost }) };
});

// Düşenin Dostu — apps/games paketinden lazy yüklenir (K11).
registerGame("dusenin-dostu", async () => {
  const { DuseninDostuModule } = await import("@bulmacanya/games/dusenin-dostu");
  return { default: new DuseninDostuModule({ hintHost: duseninDostuHintHost }) };
});

// YolGezer — apps/games paketinden lazy yüklenir (hub mod/kademe seçer).
registerGame("isinci", async () => {
  const { IsinciModule } = await import("@bulmacanya/games/isinci");
  return { default: new IsinciModule({ hintHost: isinciHintHost }) };
});

// SözKilit — dönen harf halkaları; ipuçları coin ile.
registerGame("cilingir", async () => {
  const { CilingirModule } = await import("@bulmacanya/games/cilingir");
  return { default: new CilingirModule() };
});

// DesenÇarkı — halkaları çevirip şekilleri eksenlerde hizala; ipuçları coin ile.
registerGame("desen-carki", async () => {
  const { DesenCarkiModule } = await import("@bulmacanya/games/desen-carki");
  return { default: new DesenCarkiModule() };
});

// Ezberci — sisli harf penceresinden kelime kurma; ipuçları coin ile.
registerGame("ezberci", async () => {
  const { EzberciModule } = await import("@bulmacanya/games/ezberci");
  return { default: new EzberciModule({ hintHost: ezberciHintHost }) };
});

// TaşUstası — düşük profil hesaplama (taş füzyonu/yeme); ipuçları coin ile.
registerGame("tas-ustasi", async () => {
  const { TasUstasiModule } = await import("@bulmacanya/games/tas-ustasi");
  return { default: new TasUstasiModule({ hintHost: tasUstasiHintHost }) };
});

// Denkilit — kadran kilitli hesaplama (denklem/çift pencere/işaret ışınları); ipuçları coin ile.
registerGame("denkilit", async () => {
  const { DenkilitModule } = await import("@bulmacanya/games/denkilit");
  return { default: new DenkilitModule({ hintHost: denkilitHintHost }) };
});

// DenklemKurdu — denklem + gizli kelime + saatlik günlük seri; ipuçları coin ile.
registerGame("denklem-kurdu", async () => {
  const { DenklemKurduModule } = await import("@bulmacanya/games/denklem-kurdu");
  return { default: new DenklemKurduModule({ hintHost: denklemKurduHintHost }) };
});

// DilliDüdük — dil kelimesi öğrenme (kasa kilit çarkları + MP3 telaffuz); ipucu coin ile.
registerGame("dilliduduk", async () => {
  const { DilliDudukModule } = await import("@bulmacanya/games/dilliduduk");
  return { default: new DilliDudukModule({ hintHost: dillidudukHintHost }) };
});

// TetroSlot — tetromino kaplama (4 makara × parça adayları); ipucu coin ile.
registerGame("tetro-slot", async () => {
  const { TetroSlotModule } = await import("@bulmacanya/games/tetro-slot");
  return { default: new TetroSlotModule({ hintHost: tetroSlotHintHost }) };
});

// RoboKod — program editörü (karolar + TEKRAR/KOŞUL blokları); ipucu coin ile.
registerGame("robo-kod", async () => {
  const { RoboKodModule } = await import("@bulmacanya/games/robo-kod");
  return { default: new RoboKodModule({ hintHost: roboKodHintHost }) };
});

type View =
  | "home"
  | "shapetris-hub"
  | "game7-hub"
  | "dusenin-dostu-hub"
  | "isinci-hub"
  | "cilingir-hub"
  | "desen-carki-hub"
  | "ezberci-hub"
  | "tas-ustasi-hub"
  | "denkilit-hub"
  | "denklem-kurdu-hub"
  | "dilliduduk-hub"
  | "tetro-slot-hub"
  | "robo-kod-hub";

const HUB_VIEWS: Record<GameId, View> = {
  shapetris: "shapetris-hub",
  game7: "game7-hub",
  "dusenin-dostu": "dusenin-dostu-hub",
  isinci: "isinci-hub",
  cilingir: "cilingir-hub",
  "desen-carki": "desen-carki-hub",
  ezberci: "ezberci-hub",
  "tas-ustasi": "tas-ustasi-hub",
  denkilit: "denkilit-hub",
  "denklem-kurdu": "denklem-kurdu-hub",
  dilliduduk: "dilliduduk-hub",
  "tetro-slot": "tetro-slot-hub",
  "robo-kod": "robo-kod-hub",
};

export function App() {
  const [view, setView] = useState<View>("home");
  const settings = useSettings();
  const shopOpen = useSyncExternalStore(subscribeCoinShop, isCoinShopOpen, () => false);
  // Oyun açılış/kapanışında (exit) App yeniden render olur → alttaki hub taze veriyi okur.
  useSyncExternalStore(subscribeSession, getSessionVersion, () => 0);

  // K16/K18: oyun ekranlarındaki coin chip'i / HintSheet "Coin al" bu köprüyle vitrini açar
  // (oyun duraklatılır); bakiye profil store'undan reaktif okunur.
  useEffect(() => {
    setCoinShopBridge({
      open: () => {
        pauseActiveModule();
        openCoinShop();
      },
      getBalance: () => loadProfile().coins,
      subscribeBalance: subscribeProfile,
    });
    return () => setCoinShopBridge(null);
  }, []);

  return (
    <ThemeProvider mode={settings.theme}>
      <IonApp>
        <IonPage>
          <IonContent>
            {view === "home" ? (
              <HomePage onPlay={(id) => setView(HUB_VIEWS[id])} />
            ) : view === "shapetris-hub" ? (
              <ShapetrisHub onBack={() => setView("home")} />
            ) : view === "game7-hub" ? (
              <Game7Hub onBack={() => setView("home")} />
            ) : view === "dusenin-dostu-hub" ? (
              <DuseninDostuHub onBack={() => setView("home")} />
            ) : view === "isinci-hub" ? (
              <IsinciHub onBack={() => setView("home")} />
            ) : view === "cilingir-hub" ? (
              <CilingirHub onBack={() => setView("home")} />
            ) : view === "desen-carki-hub" ? (
              <DesenCarkiHub onBack={() => setView("home")} />
            ) : view === "ezberci-hub" ? (
              <EzberciHub onBack={() => setView("home")} />
            ) : view === "tas-ustasi-hub" ? (
              <TasUstasiHub onBack={() => setView("home")} />
            ) : view === "denkilit-hub" ? (
              <DenkilitHub onBack={() => setView("home")} />
            ) : view === "denklem-kurdu-hub" ? (
              <DenklemKurduHub onBack={() => setView("home")} />
            ) : view === "dilliduduk-hub" ? (
              <DilliDudukHub onBack={() => setView("home")} />
            ) : view === "tetro-slot-hub" ? (
              <TetroSlotHub onBack={() => setView("home")} />
            ) : (
              <RoboKodHub onBack={() => setView("home")} />
            )}
          </IonContent>
        </IonPage>
      </IonApp>
      {/* K16: her yerden açılan ortak vitrin; kapanınca duraklatılan oyun kaldığı yerden sürer. */}
      <CoinShopModal
        open={shopOpen}
        onClose={() => {
          closeCoinShop();
          resumeActiveModule();
        }}
      />
    </ThemeProvider>
  );
}
