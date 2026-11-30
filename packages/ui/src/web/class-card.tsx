import { cx } from "./cx";
import { Icon } from "./icon";
import { ProgressBar } from "./progress-bar";
import { courseVars } from "./tone";

export interface ClassCardProps {
  start: string;
  end: string;
  title: string;
  /** "0531-1104 · Lab" */
  meta: string;
  teacher: string;
  room: string;
  /** Lab group badge, e.g. "A1". */
  badge?: string;
  colorIndex: number;
  /** Exception text shown on the card, e.g. "Cancelled". */
  status?: string;
  cancelled?: boolean;
  /** Today only: the class is running or already over. */
  live?: "ongoing" | "ended";
  /** "Ongoing" / "Ended", shown in the card's top-right corner. */
  liveLabel?: string;
  /** Running class: time passed of its length, shown under the card. */
  progress?: { value: number; passed: string; left: string };
  teacherLabel?: string;
  roomLabel?: string;
  onClick?: () => void;
  onTeacher?: () => void;
  onRoom?: () => void;
}

const CHIP =
  "inline-flex h-7 min-w-11 items-center gap-1 rounded-full px-2.5 font-body text-[12px] font-semibold hover:opacity-85";
const CORNER_PILL =
  "inline-flex items-center gap-1.5 rounded-full px-2 py-px font-body text-[11px] leading-[15px] font-semibold";

/** Pulsing green dot of a running class. */
export function LiveDot({ size = 7 }: { size?: number }) {
  return (
    <span aria-hidden="true" className="relative inline-flex" style={{ width: size, height: size }}>
      <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-accent opacity-75" />
      <span className="relative inline-flex h-full w-full rounded-full bg-accent" />
    </span>
  );
}

/**
 * Routine daily card: time rail (start · dotted line · end) and a gradient
 * course card; today a running class says "Ongoing" with a live progress bar
 * under the card, and a finished one says "Ended" (like the phone).
 */
export function ClassCard(props: ClassCardProps) {
  const c = courseVars(props.colorIndex);
  const ended = props.live === "ended";
  const ongoing = props.live === "ongoing";
  const liveLabel = props.live ? props.liveLabel : undefined;
  const corner = Boolean(props.badge || liveLabel);
  return (
    <div className="flex gap-2.5">
      <div className="flex w-[46px] shrink-0 flex-col items-center py-0.5 font-body text-small">
        <span className={cx("font-semibold", ended ? "text-text-muted" : "text-text")}>
          {props.start}
        </span>
        <span
          aria-hidden="true"
          className="my-1 w-0 flex-1 border-l-[3px] border-dotted"
          style={{ borderColor: c.fill2 }}
        />
        <span className="text-text-muted">{props.end}</span>
      </div>
      <div className="flex min-w-0 flex-1 flex-col gap-2">
        <div
          className={cx(
            "relative rounded-card p-3 shadow-card transition-[transform,opacity] hover:-translate-y-0.5",
            props.cancelled ? "opacity-70" : ended ? "opacity-55" : undefined,
          )}
          style={{ background: c.gradient, color: c.onFill }}
        >
          <button
            type="button"
            onClick={props.onClick}
            className={cx("block w-full text-left", corner && (liveLabel ? "pr-20" : "pr-9"))}
          >
            <span
              className={cx(
                "line-clamp-2 font-body text-body font-bold",
                props.cancelled && "line-through",
              )}
            >
              {props.title}
            </span>
            <span className="block truncate font-body text-small opacity-85">{props.meta}</span>
          </button>
          {corner ? (
            <span className="absolute top-3 right-3 flex flex-col items-end gap-1.5">
              {liveLabel ? (
                <span
                  className={cx(CORNER_PILL, ongoing && "bg-text text-bg")}
                  style={ongoing ? undefined : { background: c.chip, color: c.onFill }}
                >
                  {ongoing ? <LiveDot /> : null}
                  {liveLabel}
                </span>
              ) : null}
              {props.badge ? (
                <span className={cx(CORNER_PILL, "bg-text text-bg")}>{props.badge}</span>
              ) : null}
            </span>
          ) : null}
          {props.status ? (
            <p className="mt-1.5 inline-block rounded-full bg-white/20 px-2 py-0.5 font-body text-[12px] font-semibold">
              {props.status}
            </p>
          ) : null}
          <div className="mt-2 flex flex-wrap gap-1.5">
            <button
              type="button"
              aria-label={props.teacherLabel}
              onClick={props.onTeacher}
              className={CHIP}
              style={{ background: c.chip }}
            >
              <Icon name="user" size={13} />
              {props.teacher}
            </button>
            <button
              type="button"
              aria-label={props.roomLabel}
              onClick={props.onRoom}
              className={CHIP}
              style={{ background: c.chip }}
            >
              <Icon name="pin" size={13} />
              {props.room}
            </button>
          </div>
        </div>
        {props.progress ? (
          <div className="flex flex-col gap-1 px-0.5">
            <ProgressBar
              value={props.progress.value}
              color={c.onTint}
              track="var(--nfe-border)"
              label={`${props.progress.passed} · ${props.progress.left}`}
            />
            <div className="flex justify-between font-body text-small">
              <span className="text-text-muted">{props.progress.passed}</span>
              <span className="font-semibold text-text">{props.progress.left}</span>
            </div>
          </div>
        ) : null}
      </div>
    </div>
  );
}
