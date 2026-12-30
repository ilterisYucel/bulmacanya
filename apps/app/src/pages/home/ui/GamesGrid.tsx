/**
 * Oyun grid'i (ANA-EKRAN-SPEC UC-4, FR-4.3/4.4/4.5; SKILL-SISTEMI K9).
 * Responsive: <768px 1, 768-1199px 2, >=1200px 3 sütun (home.css).
 * Yalnız kayıtlı oyunlar render edilir — kayıt listesi sayfadan gelir (FSD: feature→feature YOK).
 * Her kart oyunun skill'lerini renkli tag chip'leri olarak gösterir.
 */
import { visibleGames, type GameId } from "../../../entities/game";
import {
  SKILL_LABEL_KEYS,
  SKILL_MAX,
  rewardLocked,
  rewardSkillForGame,
  type SkillId,
} from "../../../entities/skill";
import { t } from "../../../shared/lib";
import { Icon } from "../../../shared/ui";

export function GamesGrid({
  registered,
  skills,
  onPlay,
}: {
  registered: readonly string[];
  skills: Record<SkillId, number>;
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
          {games.map((game) => {
            // Ödül oyunu: unlock skill eşiğinin altında → canlı kart + kilit
            // rozeti (🔒 skill x/100; kart yine hub'a açılır, işlevsel geçit
            // hub'daki butondadır — test/prod aynı görünüm).
            const rewardSkill = rewardSkillForGame(game.id);
            const locked = rewardLocked(game.id, skills);
            const rewardValue =
              rewardSkill !== null
                ? Math.min(SKILL_MAX, skills[rewardSkill] ?? 0)
                : 0;
            return (
              <button
                key={game.id}
                type="button"
                className={`game-card${locked ? " game-card--locked" : ""}`}
                data-reward-locked={locked ? "true" : "false"}
                onClick={() => onPlay(game.id)}
              >
                {locked && rewardSkill !== null && (
                  <span
                    className="game-card__reward"
                    data-reward-value={rewardValue}
                  >
                    <Icon name="lock" size={13} />
                    {t(SKILL_LABEL_KEYS[rewardSkill])} {rewardValue}/
                    {SKILL_MAX}
                  </span>
                )}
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
            );
          })}
        </div>
      )}
    </section>
  );
}
