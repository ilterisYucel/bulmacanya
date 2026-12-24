/**
 * GameScreen — oyun ekranı kabuğu (ANA-EKRAN FR-4.10).
 *
 * Header (ikon + başlık + stat chip'leri + eylem butonları) ayrı bir banttır;
 * oyun canvas'ı `[data-canvas-area]` içinde, header ile KESİŞMEZ.
 * ≥1400px: sol ray (ikon/başlık/istatistik) + sağ ray (dikey eylemler) açılır;
 * <768px: eylemler ikon-only ve header sarar (taşma yok).
 */
import type { CSSProperties, ReactNode, Ref } from "react";
import type { IconName } from "@bulmacanya/ui";
import { GameIcon } from "./Icon";
import { requestCoinShop, useCoinBalance } from "./shopBridge";
import "./game-screen.css";

export interface GameStat {
  label: string;
  value: string;
  /** Ray/kompakt gösterimde değerin anlamını veren ikon. */
  icon?: IconName;
}

export interface GameAction {
  id: string;
  icon: IconName;
  label: string;
  onClick: () => void;
  disabled?: boolean;
  active?: boolean;
}

/** Oyun modülünün canvas alanını ölçebilmesi için köprü (FR-4.10). */
export interface CanvasAreaHost {
  attachCanvasArea(el: HTMLElement): void;
}

function ActionButton({ action, stacked = false }: { action: GameAction; stacked?: boolean }) {
  return (
    <button
      type="button"
      className={`game-action${stacked ? " game-action--stack" : ""}${action.active ? " is-active" : ""}`}
      aria-label={action.label}
      title={action.label}
      disabled={action.disabled}
      onClick={action.onClick}
    >
      <GameIcon name={action.icon} size={18} />
      <span>{action.label}</span>
    </button>
  );
}

/**
 * K16/K18: her oyun ekranında görünür coin chip'i (bakiye + "+" rozeti) — tıkla → vitrin.
 * <1400px header'da, ≥1400px sağ rayda gösterilir (aynı bileşen, iki yerleşim).
 */
function CoinChip({ variant }: { variant: "header" | "rail" }) {
  const balance = useCoinBalance();
  return (
    <button
      type="button"
      className={`game-coin-chip game-coin-chip--${variant}`}
      data-coin-shop-open
      aria-label={`Coin: ${balance}`}
      title="Coin al"
      onClick={requestCoinShop}
    >
      <GameIcon name="coin" size={16} />
      <span className="game-coin-chip__label">Coin</span>
      <span className="game-coin-chip__value">{balance}</span>
      <span className="game-coin-chip__plus" aria-hidden="true" />
    </button>
  );
}

export function GameScreen({
  icon,
  title,
  stats,
  actions,
  canvasRef,
  background = "#2E3436",
  children,
}: {
  icon: IconName;
  title: string;
  stats: readonly GameStat[];
  actions: readonly GameAction[];
  canvasRef?: Ref<HTMLDivElement>;
  background?: string;
  children: ReactNode;
}) {
  return (
    <div className="game-screen" style={{ "--gs-bg": background } as CSSProperties}>
      <aside className="game-screen__rail game-screen__rail--left">
        <span className="game-screen__rail-icon">
          <GameIcon name={icon} size={34} />
        </span>
        <h1 className="game-screen__rail-title">{title}</h1>
        <dl className="game-screen__rail-stats">
          {stats.map((stat) => (
            <div key={stat.label} className="game-screen__rail-stat">
              <dt>
                {stat.icon && <GameIcon name={stat.icon} size={14} />}
                <span>{stat.label}</span>
              </dt>
              <dd>{stat.value}</dd>
            </div>
          ))}
        </dl>
      </aside>

      <section className="game-screen__frame">
        <header className="game-screen__header">
          <span className="game-screen__icon">
            <GameIcon name={icon} size={20} />
          </span>
          <h1 className="game-screen__title">{title}</h1>
          <ul className="game-screen__stats">
            {stats.map((stat) => (
              <li key={stat.label} className="game-chip">
                <span className="game-chip__label">{stat.label}</span>
                <span className="game-chip__value">{stat.value}</span>
              </li>
            ))}
          </ul>
          <div className="game-screen__actions">
            {/* Coin chip aksiyon grubunun içinde: mobilde İpucu'nun yanında kalır, birlikte sarar. */}
            <CoinChip variant="header" />
            {actions.map((action) => (
              <ActionButton key={action.id} action={action} />
            ))}
          </div>
        </header>
        <div className="game-screen__canvas" ref={canvasRef} data-canvas-area>
          {children}
        </div>
      </section>

      <aside className="game-screen__rail game-screen__rail--right">
        <div className="game-screen__rail-actions">
          <CoinChip variant="rail" />
          {actions.map((action) => (
            <ActionButton key={action.id} action={action} stacked />
          ))}
        </div>
      </aside>
    </div>
  );
}
