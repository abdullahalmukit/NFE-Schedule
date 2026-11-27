import type { IconName } from "../icon-names";
import type { Tone } from "../theme";
import { cx } from "./cx";
import { Icon } from "./icon";
import { toneClass, toneGradient } from "./tone";

export interface MenuTileProps {
  icon: IconName;
  label: string;
  /** Colour of the tile: a soft tint with a gradient icon square. */
  tone: Tone;
  onClick?: () => void;
}

export function MenuTile({ icon, label, tone, onClick }: MenuTileProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cx(
        "flex min-h-22 w-full flex-col items-start justify-between gap-3 rounded-card p-3 text-left transition-transform hover:-translate-y-0.5",
        toneClass[tone],
      )}
    >
      <span
        className="flex h-9 w-9 items-center justify-center rounded-[11px] text-white"
        style={{ background: toneGradient(tone) }}
      >
        <Icon name={icon} size={18} />
      </span>
      <span className="font-body text-small font-semibold text-text">{label}</span>
    </button>
  );
}
