/**
 * Stone — pip/onluk temsilli sayı taşı (K2) + Aç Taş taş bileşeni.
 * ≤9: zar yüzü nokta deseni; ≥10: altın onluk çubukları; her taşta köşede küçük rakam.
 */
import { GameIcon } from "../../shared/Icon";
import type { Stone } from "../model/types";
import { STR } from "./strings";

const PIP_LAYOUTS: Record<number, readonly number[]> = {
  0: [],
  1: [4],
  2: [0, 8],
  3: [0, 4, 8],
  4: [0, 2, 6, 8],
  5: [0, 2, 4, 6, 8],
  6: [0, 2, 3, 5, 6, 8],
  7: [0, 2, 3, 4, 5, 6, 8],
  8: [0, 1, 2, 3, 5, 6, 7, 8],
  9: [0, 1, 2, 3, 4, 5, 6, 7, 8],
};

export function Pips({ value }: { value: number }) {
  if (value >= 10) {
    const tens = Math.floor(value / 10);
    return (
      <span className="tas-pips tas-pips--ten" aria-hidden="true">
        {Array.from({ length: tens }, (_, i) => (
          <span key={i} className="tas-ten-bar" />
        ))}
      </span>
    );
  }
  const cells = PIP_LAYOUTS[value] ?? [];
  return (
    <svg className="tas-pips" viewBox="0 0 30 30" aria-hidden="true" focusable="false">
      {cells.map((cell) => {
        const col = cell % 3;
        const row = Math.floor(cell / 3);
        return <circle key={cell} cx={5 + col * 10} cy={5 + row * 10} r={2.8} />;
      })}
    </svg>
  );
}

/** Aç Taş modu taş butonu (pip'li, aç taş/tuzak/komşu vurgulu — K27). */
export function StoneTile({
  stone,
  index,
  reachable,
  hinted,
  disabled,
  onClick,
}: {
  stone: Stone;
  index: number;
  reachable: boolean;
  hinted: boolean;
  disabled: boolean;
  onClick: () => void;
}) {
  const label = stone.hungry
    ? STR.hungryLabel(stone.value)
    : stone.trap
      ? STR.trapLabel(stone.value)
      : STR.stoneLabel(stone.value);
  const classes = [
    "tas-stone",
    stone.hungry ? "is-hungry" : "",
    reachable && !stone.hungry ? "is-reachable" : "",
    stone.trap ? "is-trap" : "",
    hinted ? "is-hint" : "",
    stone.value >= 10 ? "is-ten" : "",
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <button
      type="button"
      className={classes}
      data-stone-index={index}
      data-stone-value={stone.value}
      data-trap={stone.trap ? "true" : undefined}
      data-hint={hinted ? "true" : undefined}
      aria-label={label}
      disabled={disabled}
      onClick={onClick}
    >
      <Pips value={stone.value} />
      <span className="tas-stone__num" aria-hidden="true">
        {stone.value}
      </span>
      {stone.hungry && (
        <span className="tas-stone__mark tas-stone__mark--hungry" aria-hidden="true">
          <GameIcon name="heart" size={12} />
        </span>
      )}
      {stone.trap && !stone.hungry && (
        <span className="tas-stone__mark tas-stone__mark--trap" aria-hidden="true">
          −
        </span>
      )}
    </button>
  );
}
