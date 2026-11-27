"use client";
/** N-2 weekly view on the web: working days as rows × time slots (RT-3), like the phone. */
import {
  colorSequence,
  dayIndexOfDate,
  formatTime,
  gridCells,
  localDigits,
  type CourseColorMap,
  type DayRoutine,
  type GridCell,
  type Locale,
  type MessageKey,
  type Names,
  type RoutineEntry,
  type TimeSlotRow,
} from "@nfe/core";
import { courseVars } from "@nfe/ui/web";

const COL = 76;
const LANE = 52;
const DAY_COL = 56;

/** Classes that overlap in one day go on separate lanes. */
function lanes(cells: GridCell[]): { cell: GridCell; lane: number }[] {
  const ends: number[] = [];
  return [...cells]
    .sort((a, b) => a.col - b.col)
    .map((cell) => {
      let lane = ends.findIndex((end) => end <= cell.col);
      if (lane < 0) lane = ends.length;
      ends[lane] = cell.col + cell.span;
      return { cell, lane };
    });
}

export function WeekGrid(p: {
  days: DayRoutine[];
  timeSlots: TimeSlotRow[];
  workingDays: readonly number[];
  today: string;
  names: Names;
  locale: Locale;
  tr: (key: MessageKey) => string;
  /** Course colours of the routine shown (`sectionColorMap`). */
  colorMap?: CourseColorMap;
  onOpen: (e: RoutineEntry, date: string) => void;
}) {
  const slots = [...p.timeSlots].sort((a, b) => a.position - b.position);
  const rows = p.days.filter((d) => p.workingDays.includes(dayIndexOfDate(d.date)));
  const width = slots.length * COL;
  // Per day: each course its own colour, two classes in a row never the same.
  const colorsOf = (d: DayRoutine) => {
    const seq = colorSequence(
      d.entries.map((e) => p.names.courseCode(e.courseId)),
      p.colorMap,
    );
    return new Map(d.entries.map((e, i) => [e.key, seq[i] ?? 0]));
  };

  return (
    <div className="overflow-x-auto">
      <div style={{ width: DAY_COL + width }}>
        <div className="mb-2 flex" style={{ marginLeft: DAY_COL }}>
          {slots.map((s) => (
            <span
              key={s.id}
              className="font-body text-caption text-text-muted"
              style={{ width: COL }}
            >
              {formatTime(s.start_time, "file", p.locale)}
            </span>
          ))}
        </div>
        {rows.map((d) => {
          const placed = lanes(gridCells(d.entries, slots));
          const laneCount = Math.max(1, ...placed.map((x) => x.lane + 1));
          const isToday = d.date === p.today;
          return (
            <div key={d.date} className="flex border-t border-border py-1.5">
              <div
                className={`flex flex-col justify-center ${isToday ? "text-accent" : "text-text-muted"}`}
                style={{ width: DAY_COL }}
              >
                <span className="font-body text-small font-semibold">
                  {p.tr(`dayShort.${dayIndexOfDate(d.date)}` as MessageKey)}
                </span>
                <span className="font-body text-caption">
                  {localDigits(Number(d.date.slice(8)), p.locale)}
                </span>
              </div>
              <div className="relative" style={{ width, height: laneCount * LANE }}>
                {d.off ? (
                  <p className="mt-4 font-body text-small text-text-muted">
                    {d.off.title || p.tr(`rt.off.${d.off.type}` as MessageKey)}
                  </p>
                ) : null}
                {placed.map(({ cell, lane }) => {
                  const e = cell.entry;
                  const code = p.names.courseCode(e.courseId);
                  const tone = courseVars(colorsOf(d).get(e.key) ?? 0);
                  const cancelled = e.status === "cancelled";
                  return (
                    <button
                      type="button"
                      key={e.key}
                      onClick={() => p.onOpen(e, d.date)}
                      title={`${p.names.courseTitle(e.courseId)}, ${formatTime(e.start, "file", p.locale)}`}
                      className="absolute overflow-hidden rounded-[10px] p-1.5 text-left"
                      style={{
                        left: cell.col * COL,
                        top: lane * LANE,
                        width: cell.span * COL - 4,
                        height: LANE - 4,
                        backgroundColor: tone.fill,
                        color: tone.onFill,
                        opacity: cancelled ? 0.5 : 1,
                      }}
                    >
                      <p
                        className={`truncate font-body text-small font-semibold ${cancelled ? "line-through" : ""}`}
                      >
                        {code}
                      </p>
                      <p className="truncate font-body text-caption">{p.names.room(e.roomId)}</p>
                    </button>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
