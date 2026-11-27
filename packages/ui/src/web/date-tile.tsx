import type { GradientName } from "../theme";
import { cx } from "./cx";
import { gradientBg } from "./tone";

export interface DateTileProps {
  /** "MON" */
  month: string;
  /** "16" */
  day: string;
  /** Colourful tile (white text) instead of the neutral one. */
  gradient?: GradientName;
}

export function DateTile({ month, day, gradient }: DateTileProps) {
  return (
    <span
      className={cx(
        "flex h-14 w-[50px] shrink-0 flex-col items-center justify-center rounded-xl",
        gradient ? "text-white" : "bg-surface-raised text-text",
      )}
      style={gradient ? { background: gradientBg(gradient) } : undefined}
    >
      <span
        className={cx(
          "font-body text-caption font-semibold uppercase",
          gradient ? "opacity-90" : "text-text-muted",
        )}
      >
        {month}
      </span>
      <span className="font-display text-title leading-none font-bold">{day}</span>
    </span>
  );
}
