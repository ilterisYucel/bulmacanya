/**
 * Icon atomu (UI-TOKENS-SPEC FR-3.2): path seti @bulmacanya/ui'dan gelir.
 * 24×24 viewBox; `fill` dolu gövde, `stroke` ince hat (2px, yuvarlak uç).
 * Ad union tipi sayesinde geçersiz ad derleme hatasıdır.
 */
import { icons, type IconName, type IconShape } from "@bulmacanya/ui";

export function Icon({
  name,
  size = 24,
  className,
}: {
  name: IconName;
  size?: number;
  className?: string;
}) {
  const shape: IconShape = icons[name];
  return (
    <svg
      viewBox="0 0 24 24"
      width={size}
      height={size}
      className={className}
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
