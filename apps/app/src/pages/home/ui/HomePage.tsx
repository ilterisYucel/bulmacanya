import type { GameId } from "../../../entities/game";
import { useProfile } from "../../../entities/profile";
import { listGames } from "../../../features/game-shell";
import { t } from "../../../shared/lib";
import { GamesGrid } from "./GamesGrid";
import { HomeHeader } from "./HomeHeader";
import headerUrl from "../assets/bulmacanya-header.png";
import "./home.css";

/**
 * Ana ekran (ANA-EKRAN-SPEC): banner (Bulmacanya logosu — 2026-12-01),
 * header (seviye rozeti + detay butonu + coin + ayarlar), responsive oyun grid'i.
 * Profil detayları header'daki butondan modalda açılır.
 */
export function HomePage({ onPlay }: { onPlay: (id: GameId) => void }) {
  const profile = useProfile();

  return (
    <div className="home-page">
      <img
        className="home-page__banner"
        src={headerUrl}
        alt={t("home.title")}
        width={884}
        height={167}
      />
      <HomeHeader profile={profile} />
      <GamesGrid registered={listGames()} onPlay={onPlay} />
    </div>
  );
}
