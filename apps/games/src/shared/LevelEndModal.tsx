/**
 * LevelEndModal — tüm oyunlarda ortak bölüm sonu modalı (DESIGN-LANGUAGE reçetesi).
 *
 * - `kind` ile başarı (altın/zümrüt) / başarısızlık (kırmızı) kimliği.
 * - `useEndDelay`: faz `playing`'den çıkınca modal `delayMs` (varsayılan 700 ms)
 *   sonra görünür — kullanıcı önce oyun durumunu (patlama/son tahta/ölüm) görür.
 * - İçerik oyuna özel: başlık, alt açıklama, bilgi satırları ve butonlar (children).
 */
import { useEffect, useState, type ReactNode } from "react";
import { GameIcon } from "./Icon";
import "./level-end.css";

export interface LevelEndModalProps {
  kind: "success" | "failure";
  title: string;
  /** Neden / son durum (ölüm nedeni, son kelime...). */
  subtitle?: string;
  /** Skor/hamle/kat gibi bilgi satırları. */
  lines?: string[];
  /** Kazanılan coin (UC-7 görsel ödül rozeti — 0/verilmezse gösterilmez). */
  coinReward?: number;
  /** Eylem butonları (oyun kendi stilini verir). */
  children?: ReactNode;
}

/**
 * Faz oyundan çıktıktan `delayMs` sonra `true` döner; tekrar `playing` olursa sıfırlanır.
 * Kullanıcı bölüm sonucunu (başarı/başarısızlık anı) modal inmeden önce görür.
 */
export function useEndDelay(phase: string, delayMs = 700): boolean {
  const [show, setShow] = useState(false);
  useEffect(() => {
    if (phase === "playing") {
      setShow(false);
      return;
    }
    const id = setTimeout(() => setShow(true), delayMs);
    return () => clearTimeout(id);
  }, [phase, delayMs]);
  return show;
}

export function LevelEndModal({
  kind,
  title,
  subtitle,
  lines,
  coinReward,
  children,
}: LevelEndModalProps) {
  return (
    <div className="level-end" role="dialog" aria-modal="true" aria-label={title}>
      <div className={`level-end__card level-end__card--${kind}`}>
        <span className="level-end__stripe" aria-hidden="true" />
        <span className="level-end__badge" aria-hidden="true">
          <GameIcon name={kind === "success" ? "star" : "close"} size={30} />
        </span>
        <h2 className="level-end__title">{title}</h2>
        {subtitle ? <p className="level-end__subtitle">{subtitle}</p> : null}
        {lines && lines.length > 0 ? (
          <div className="level-end__lines">
            {lines.map((line, i) => (
              <p key={i}>{line}</p>
            ))}
          </div>
        ) : null}
        {coinReward !== undefined && coinReward > 0 ? (
          <div className="level-end__coins" data-level-end-coins={coinReward}>
            <span className="level-end__coin-icon" aria-hidden="true">
              <GameIcon name="coin" size={22} />
            </span>
            <span className="level-end__coin-value">+{coinReward}</span>
          </div>
        ) : null}
        {children ? <div className="level-end__actions">{children}</div> : null}
      </div>
    </div>
  );
}
