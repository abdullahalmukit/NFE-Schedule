export interface ProgressBarProps {
  /** 0 … 1 */
  value: number;
  /** CSS colour of the filled part. */
  color: string;
  /** CSS colour of the track. */
  track: string;
  height?: number;
  label?: string;
}

/** Thin rounded progress bar (a running class: time passed of its length). */
export function ProgressBar({ value, color, track, height = 6, label }: ProgressBarProps) {
  const pct = Math.max(0, Math.min(1, Number.isFinite(value) ? value : 0)) * 100;
  return (
    <span
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(pct)}
      className="block overflow-hidden rounded-full"
      style={{ height, background: track }}
    >
      <span
        className="block h-full rounded-full transition-[width] duration-700 ease-out"
        style={{ width: `${pct}%`, background: color }}
      />
    </span>
  );
}
