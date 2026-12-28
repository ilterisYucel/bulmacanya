import { useEffect, useState } from "react";
import type { GameId } from "../../../entities/game";
import { loadProfile, useProfile } from "../../../entities/profile";
import { subscribeCoinShop } from "../../../features/purchases";
import { listGames } from "../../../features/game-shell";
import { t } from "../../../shared/lib";
import { GamesGrid } from "./GamesGrid";
import { HomeHeader } from "./HomeHeader";
import headerUrl from "../assets/bulmacanya-header.png";
import headerDarkUrl from "../assets/bulmacanya-header-dark.png";
import "./home.css";

/**
 * Ana ekran (ANA-EKRAN-SPEC): banner (Bulmacanya logosu — 2026-12-01; dark varyant 2026-12-22),
 * header (seviye rozeti + detay butonu + coin + ayarlar), responsive oyun grid'i.
 * Profil detayları header'daki butondan modalda açılır.
 */
export function HomePage({ onPlay }: { onPlay: (id: GameId) => void }) {
  const initial = useProfile();
  const [profile, setProfile] = useState(initial);

  // Vitrin açılıp kapanınca coin bakiyesini tazele (K16 — aynı ekranda satın alma).
  useEffect(
    () =>
      subscribeCoinShop(() => {
        setProfile(loadProfile());
      }),
    [],
  );

  return (
    <div className="home-page">
      <img
        className="home-page__banner home-page__banner--light"
        src={headerUrl}
        alt={t("home.title")}
        width={884}
        height={167}
      />
      <img
        className="home-page__banner home-page__banner--dark"
        src={headerDarkUrl}
        alt={t("home.title")}
        width={884}
        height={167}
      />
      <HomeHeader profile={profile} />
      <GamesGrid
        registered={listGames()}
        skills={profile.skills}
        onPlay={onPlay}
      />
    </div>
  );
}
