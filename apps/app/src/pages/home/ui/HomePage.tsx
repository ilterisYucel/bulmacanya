import type { GameId } from "../../../entities/game";
import { useProfile } from "../../../entities/profile";
import { listGames } from "../../../features/game-shell";
import { t } from "../../../shared/lib";
import { GamesGrid } from "./GamesGrid";
import { HomeHeader } from "./HomeHeader";
import "./home.css";

/**
 * Ana ekran (ANA-EKRAN-SPEC): header (seviye rozeti + detay butonu + coin + ayarlar),
 * responsive oyun grid'i. Profil detayları header'daki butondan modalda açılır.
 */
export function HomePage({ onPlay }: { onPlay: (id: GameId) => void }) {
  const profile = useProfile();

  return (
    <div className="home-page">
      <h1 className="home-page__title">{t("home.title")}</h1>
      <HomeHeader profile={profile} />
      <GamesGrid registered={listGames()} onPlay={onPlay} />
    </div>
  );
}
