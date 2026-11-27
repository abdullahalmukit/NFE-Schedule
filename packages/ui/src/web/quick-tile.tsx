import type { IconName } from "../icon-names";
import type { Tone } from "../theme";
import { Icon } from "./icon";
import { toneGradient } from "./tone";

export interface QuickTileProps {
  icon: IconName;
  label: string;
  tone: Tone;
  onClick?: () => void;
}

/** Small quick-access tile: gradient icon over a short label (four in a row). */
export function QuickTile({ icon, label, tone, onClick }: QuickTileProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="group flex min-w-0 flex-col items-center gap-1.5 text-center"
    >
      <span
        className="flex h-12 w-12 items-center justify-center rounded-2xl text-white shadow-card transition-transform group-hover:-translate-y-0.5 group-hover:scale-105"
        style={{ background: toneGradient(tone) }}
      >
        <Icon name={icon} size={22} />
      </span>
      <span className="line-clamp-2 font-body text-[12px] leading-4 text-text">{label}</span>
    </button>
  );
}
