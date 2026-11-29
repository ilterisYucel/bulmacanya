/**
 * Oyun sahneleri için ortak SVG ikon render'ı.
 * Path seti @bulmacanya/ui'dan gelir (UI-TOKENS K4/FR-3.1). app'teki Icon atomunun
 * oyun paketi içindeki eşi; app → games bağımlılığı olmadığı için ayrı durur.
 */
import { icons, type IconName, type IconShape } from "@bulmacanya/ui";

export function GameIcon({ name, size = 16 }: { name: IconName; size?: number }) {
  const shape: IconShape = icons[name];
  return (
    <svg
      viewBox="0 0 24 24"
      width={size}
      height={size}
      style={{ display: "inline-block", verticalAlign: "middle" }}
      aria-hidden="true"
      focusable="false"
    >
      {shape.fill && <path d={shape.fill} fill="currentColor" fillRule="evenodd" />}
      {shape.stroke && (
        <path
          d={shape.stroke}
          fill="none"
          stroke="currentColor"
          strokeWidth={2}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      )}
    </svg>
  );
}
