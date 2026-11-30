import { LiveDot } from "./class-card";
import { cx } from "./cx";
import { courseVars } from "./tone";

export interface ClassRowProps {
  /** "08:20" */
  time: string;
  title: string;
  /** "0531-1103 · DNU · AB-1: 304" */
  meta: string;
  /** Course colour index (hash of the course code). */
  colorIndex: number;
  /** Today only: the class is running or already over. */
  live?: "ongoing" | "ended";
  /** "Ongoing" / "Ended", shown at the end of the row. */
  liveLabel?: string;
  onClick?: () => void;
}

/** Home list row: coloured time tile + title + meta; today a running class is marked live. */
export function ClassRow({
  time,
  title,
  meta,
  colorIndex,
  live,
  liveLabel,
  onClick,
}: ClassRowProps) {
  const c = courseVars(colorIndex);
  return (
    <button
      type="button"
      onClick={onClick}
      className={cx(
        "flex w-full items-center gap-4 py-3 text-left transition-opacity focus-visible:outline-2 focus-visible:outline-accent",
        live === "ended" && "opacity-55",
      )}
    >
      <span
        className="flex h-12 w-14 shrink-0 items-center justify-center rounded-xl font-body text-small font-bold"
        style={{ background: c.tint, color: c.onTint }}
      >
        {time}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate font-body text-body font-semibold text-text">{title}</span>
        <span className="block truncate font-body text-small text-text-muted">{meta}</span>
      </span>
      {live && liveLabel ? (
        <span
          className={cx(
            "inline-flex shrink-0 items-center gap-1.5 rounded-full px-2 py-0.5 font-body text-[11px] leading-[15px] font-semibold",
            live === "ongoing" ? "bg-accent-soft text-accent" : "bg-surface-raised text-text-muted",
          )}
        >
          {live === "ongoing" ? <LiveDot /> : null}
          {liveLabel}
        </span>
      ) : null}
    </button>
  );
}
