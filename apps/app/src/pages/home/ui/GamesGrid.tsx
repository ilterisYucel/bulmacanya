/**
 * Oyun grid'i (ANA-EKRAN-SPEC UC-4, FR-4.3/4.4/4.5; SKILL-SISTEMI K9).
 * Responsive: <768px 1, 768-1199px 2, >=1200px 3 sütun (home.css).
 * Yalnız kayıtlı oyunlar render edilir — kayıt listesi sayfadan gelir (FSD: feature→feature YOK).
 * Her kart oyunun skill'lerini renkli tag chip'leri olarak gösterir.
 */
import { visibleGames, type GameId } from "../../../entities/game";
import { SKILL_LABEL_KEYS } from "../../../entities/skill";
import { t } from "../../../shared/lib";
import { Icon } from "../../../shared/ui";

export function GamesGrid({
  registered,
  onPlay,
}: {
  registered: readonly string[];
  onPlay: (id: GameId) => void;
}) {
  const games = visibleGames(registered);

  return (
    <section className="games">
      <h2 className="games__title">{t("home.games")}</h2>
      {games.length === 0 ? (
        <p className="games__empty">{t("home.noGames")}</p>
      ) : (
        <div className="games__grid">
          {games.map((game) => (
            <button
              key={game.id}
              type="button"
              className="game-card"
              onClick={() => onPlay(game.id)}
            >
              <Icon name={game.icon} size={32} />
              <span className="game-card__title">{t(game.titleKey)}</span>
              <span className="game-card__description">{t(game.descriptionKey)}</span>
              <span className="game-card__skills">
                {game.skills.map((skill) => (
                  <span
                    key={skill.id}
                    className={`skill-tag skill-tag--${skill.id}`}
                    data-skill={skill.id}
                  >
                    {t(SKILL_LABEL_KEYS[skill.id])}
                  </span>
                ))}
              </span>
            </button>
          ))}
        </div>
      )}
    </section>
  );
}
