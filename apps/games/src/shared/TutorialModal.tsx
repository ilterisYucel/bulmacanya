/**
 * TutorialModal — oyunlarda ortak "Nasıl Oynanır?" adım modalı (2026-12-22).
 * Koyu oyun paneli dili: ikon kutusu + adım noktaları + metin + pill butonlar.
 */
import { GameIcon } from "./Icon";
import "./tutorial-modal.css";

export function TutorialModal({
  step,
  steps,
  title = "Nasıl Oynanır?",
  nextLabel = "İleri",
  startLabel = "Başla",
  skipLabel = "Geç",
  onNext,
  onDone,
}: {
  step: number;
  steps: readonly string[];
  title?: string;
  nextLabel?: string;
  startLabel?: string;
  skipLabel?: string;
  onNext: () => void;
  onDone: () => void;
}) {
  const last = step >= steps.length - 1;
  return (
    <div className="tutorial-modal" role="dialog" aria-modal="true" aria-label={title}>
      <div className="tutorial-modal__card">
        <button
          type="button"
          className="tutorial-modal__close"
          aria-label="Kapat"
          onClick={onDone}
        >
          <GameIcon name="close" size={16} />
        </button>
        <span className="tutorial-modal__tile" aria-hidden="true">
          <GameIcon name="hint" size={22} />
        </span>
        <h2 className="tutorial-modal__title">{title}</h2>
        <div className="tutorial-modal__dots" aria-hidden="true">
          {steps.map((_, i) => (
            <span
              key={i}
              className={`tutorial-modal__dot${i === step ? " is-active" : ""}${i < step ? " is-done" : ""}`}
            />
          ))}
        </div>
        <p className="tutorial-modal__step">{`${step + 1} / ${steps.length}`}</p>
        <p className="tutorial-modal__text">{steps[step] ?? ""}</p>
        <div className="tutorial-modal__actions">
          <button type="button" className="game-btn" onClick={last ? onDone : onNext}>
            {last ? startLabel : nextLabel}
          </button>
          <button type="button" className="game-btn game-btn--ghost" onClick={onDone}>
            {skipLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
