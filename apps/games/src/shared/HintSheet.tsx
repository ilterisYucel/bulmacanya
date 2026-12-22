/**
 * HintSheet — ortak alttan ipucu paneli (K18, tüm oyunlar aynı yapı).
 *
 * - Üstte oyunun ipucu butonları (`children` — fiyat/disabled oyuna özel).
 * - Altta **"Coin al" satırı**: bakiye + buton → app vitrinini açar (pause/resume).
 * - `language` ile TR/EN/RU başlık/etiketler (varsayılan tr).
 */
import type { ReactNode } from "react";
import type { Language } from "@bulmacanya/shared";
import { GameIcon } from "./Icon";
import { requestCoinShop, useCoinBalance } from "./shopBridge";
import "./hint-sheet.css";

const LABELS: Record<Language, { title: string; buy: string; close: string }> = {
  tr: { title: "İpucu", buy: "Coin al", close: "Kapat" },
  en: { title: "Hint", buy: "Get coins", close: "Close" },
  ru: { title: "Подсказка", buy: "Купить монеты", close: "Закрыть" },
};

/**
 * Sheet içi standart ipucu butonu (oyunlar ortak görünüm için kullanır):
 * solda etiket, sağda coin maliyeti chip'i (K19 — fiyat her butonda görünür).
 */
export function HintSheetButton({
  label,
  cost,
  disabled,
  onClick,
}: {
  label: string;
  cost?: number;
  disabled?: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      className="hint-sheet__btn"
      disabled={disabled}
      onClick={onClick}
    >
      <span className="hint-sheet__btn-label">{label}</span>
      {typeof cost === "number" ? (
        <span className="hint-sheet__cost" data-hint-cost={cost}>
          <GameIcon name="coin" size={16} />
          <span>{cost}</span>
        </span>
      ) : null}
    </button>
  );
}

export interface HintSheetProps {
  open: boolean;
  onClose: () => void;
  language?: Language;
  /** Başlık (verilmezse dil varsayılanı "İpucu"). */
  title?: string;
  /** Kapat etiketi (verilmezse dil varsayılanı). */
  closeLabel?: string;
  /** "Coin al" etiketi (verilmezse dil varsayılanı). */
  buyLabel?: string;
  /** İpucu butonları. */
  children: ReactNode;
}

export function HintSheet({
  open,
  onClose,
  language = "tr",
  title,
  closeLabel,
  buyLabel,
  children,
}: HintSheetProps) {
  const balance = useCoinBalance();
  if (!open) return null;
  const L = LABELS[language] ?? LABELS.tr;
  return (
    <div
      className="hint-sheet"
      data-hint-sheet
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className="hint-sheet__panel"
        role="dialog"
        aria-modal="true"
        aria-label={title ?? L.title}
      >
        <div className="hint-sheet__head">
          <strong>{title ?? L.title}</strong>
          <button
            type="button"
            className="hint-sheet__close"
            aria-label={closeLabel ?? L.close}
            data-hint-sheet-close
            onClick={onClose}
          >
            ×
          </button>
        </div>
        <div className="hint-sheet__actions">{children}</div>
        {/* K18: ihtiyaç anında coin girişi — bakiye + satın alma */}
        <div className="hint-sheet__coins" data-hint-sheet-coins>
          <span className="hint-sheet__balance">
            <GameIcon name="coin" size={16} />
            <span>{balance}</span>
          </span>
          <button
            type="button"
            className="hint-sheet__buy"
            data-hint-sheet-buy
            onClick={requestCoinShop}
          >
            + {buyLabel ?? L.buy}
          </button>
        </div>
      </div>
    </div>
  );
}
