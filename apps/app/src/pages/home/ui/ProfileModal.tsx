/**
 * Profil modalı (ANA-EKRAN FR-4.2): büyük seviye rozeti + ilerleme + 5 skill.
 * Ortak modal kabuğu (shared/ui/modal.css) ile oyun görünümü.
 */
import { IonContent, IonModal } from "@ionic/react";
import type { ProfileState, SkillId } from "../../../entities/profile";
import { levelProgress, profileScore, SKILL_IDS } from "../../../entities/profile";
import { t, type TrKey } from "../../../shared/lib";
import { Icon } from "../../../shared/ui";
import "../../../shared/ui/modal.css";

const SKILL_LABELS: Record<SkillId, TrKey> = {
  zeka: "profile.zeka",
  hafiza: "profile.hafiza",
  dikkat: "profile.dikkat",
  refleks: "profile.refleks",
  hesaplama: "profile.hesaplama",
};

export function ProfileModal({
  profile,
  isOpen,
  onClose,
}: {
  profile: ProfileState;
  isOpen: boolean;
  onClose: () => void;
}) {
  const score = profileScore(profile);
  const progress = levelProgress(score);

  return (
    <IonModal
      isOpen={isOpen}
      onDidDismiss={onClose}
      aria-label={t("profile.details")}
      className="bc-modal"
    >
      <IonContent className="bc-modal__content">
        <div className="bc-modal__body">
          <header className="bc-modal__header">
            <span className="bc-modal__tile">
              <Icon name="person" size={24} />
            </span>
            <h2 className="bc-modal__title">{t("profile.details")}</h2>
            <button
              type="button"
              className="bc-modal__close"
              aria-label={t("settings.close")}
              onClick={onClose}
            >
              <Icon name="close" size={20} />
            </button>
          </header>

          <section className="bc-modal__card profile-level">
            <div className="profile-level__badge">
              <span className="profile-level__badge-label">{t("profile.level")}</span>
              <span className="profile-level__badge-value">{progress.level}</span>
            </div>
            <div className="profile-level__progress">
              <div
                className="profile-level__bar"
                role="progressbar"
                aria-valuemin={0}
                aria-valuemax={progress.next ?? progress.score}
                aria-valuenow={progress.score}
              >
                <span
                  className="profile-level__fill"
                  style={{ width: `${Math.round(progress.ratio * 100)}%` }}
                />
              </div>
              <small className="profile-level__score">
                {progress.score}
                {progress.next !== null ? ` / ${progress.next}` : ""}
              </small>
            </div>
          </section>

          <section className="bc-modal__card">
            <ul className="profile-skills">
              {SKILL_IDS.map((id) => {
                const value = Math.max(0, Math.min(100, profile.skills[id] ?? 0));
                return (
                  <li key={id} className="profile-skill">
                    <span>{t(SKILL_LABELS[id])}</span>
                    <span className="profile-skill__bar">
                      <span className="profile-skill__fill" style={{ width: `${value}%` }} />
                    </span>
                    <span className="profile-skill__value">{value}</span>
                  </li>
                );
              })}
            </ul>
          </section>
        </div>
      </IonContent>
    </IonModal>
  );
}
