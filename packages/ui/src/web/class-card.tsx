import { cx } from "./cx";
import { Icon } from "./icon";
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
  teacherLabel?: string;
  roomLabel?: string;
  onClick?: () => void;
  onTeacher?: () => void;
  onRoom?: () => void;
}

const CHIP =
  "inline-flex h-7 min-w-11 items-center gap-1 rounded-full px-2.5 font-body text-[12px] font-semibold hover:opacity-85";

/** Routine daily card: time rail (start · dotted line · end) and a gradient course card. */
export function ClassCard(props: ClassCardProps) {
  const c = courseVars(props.colorIndex);
  return (
    <div className="flex gap-2.5">
      <div className="flex w-[46px] shrink-0 flex-col items-center py-0.5 font-body text-small">
        <span className="font-semibold text-text">{props.start}</span>
        <span
          aria-hidden="true"
          className="my-1 w-0 flex-1 border-l-[3px] border-dotted"
          style={{ borderColor: c.fill2 }}
        />
        <span className="text-text-muted">{props.end}</span>
      </div>
      <div
        className={cx(
          "relative min-w-0 flex-1 rounded-card p-3 shadow-card transition-transform hover:-translate-y-0.5",
          props.cancelled && "opacity-70",
        )}
        style={{ background: c.gradient, color: c.onFill }}
      >
        <button type="button" onClick={props.onClick} className="block w-full pr-9 text-left">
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
        {props.badge ? (
          <span className="absolute top-3 right-3 rounded-md bg-text px-1.5 py-px font-body text-caption font-bold text-bg">
            {props.badge}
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
    </div>
  );
}
