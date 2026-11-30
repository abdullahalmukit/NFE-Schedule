"use client";
/** Screen 3 body on the web: class cards with free time between them (RT-2), like the phone. */
import { Fragment } from "react";
import {
  colorSequence,
  fill,
  formatDuration,
  formatTime,
  freeGaps,
  shortDate,
  type CourseColorMap,
  type DayRoutine,
  type LiveState,
  type Locale,
  type MessageKey,
  type Names,
  type RoutineEntry,
} from "@nfe/core";
import { ClassCard, EmptyState, FreeTimeBlock } from "@nfe/ui/web";

export interface DayViewProps {
  day: DayRoutine;
  names: Names;
  locale: Locale;
  tr: (key: MessageKey) => string;
  /** Classes changed in the newest version (RT-7). */
  changed: Set<string>;
  /** Live states, only for today (RT-6). */
  live: Map<string, LiveState>;
  /** The day shown is today (the empty message says "today"). */
  isToday?: boolean;
  /** Course colours of the routine shown (`sectionColorMap`). */
  colorMap?: CourseColorMap;
  /** Section shown, to label classes from another section (extra courses). */
  sectionId: string;
  /** Course of a class slot (for classes moved to another day). */
  courseOfSlot: (slotId: string) => string | null;
  onOpen: (e: RoutineEntry) => void;
  onTeacher: (id: string) => void;
  onRoom: (id: string) => void;
}

export function DayView(p: DayViewProps) {
  const { tr, locale } = p;
  const time = (v: string) => formatTime(v, "file", locale);
  const n = p.names;

  if (p.day.off) {
    return (
      <EmptyState
        icon="sparkles"
        gradient="sunset"
        title={p.day.off.title || tr(`rt.off.${p.day.off.type}` as MessageKey)}
        body={tr(p.isToday ? "rt.offDayBody" : "rt.freeDayBody")}
      />
    );
  }

  const gaps = freeGaps(p.day.entries, 1);
  // Each course its own colour; two classes in a row never share one.
  const colors = colorSequence(
    p.day.entries.map((e) => n.courseCode(e.courseId)),
    p.colorMap,
  );
  const status = (e: RoutineEntry) => {
    const parts: string[] = [];
    const l = p.live.get(e.key);
    if (l?.kind === "next")
      parts.push(fill(tr("rt.next"), { m: formatDuration(l.minutesTo, locale) }));
    if (e.status === "cancelled") parts.push(tr("home.cancelled"));
    if (e.status === "room_changed")
      parts.push(fill(tr("rt.roomChanged"), { room: n.room(e.roomId) }));
    if (e.status === "moved_here") parts.push(tr("rt.movedHere"));
    if (e.status === "makeup") parts.push(tr("rt.makeup"));
    if (e.classSlotId && p.changed.has(e.classSlotId) && e.status === "normal")
      parts.push(tr("rt.changed"));
    // A teacher's own routine (no section, FAC-3) names each class's section.
    if (!p.sectionId) parts.push(n.section(e.sectionId));
    else if (e.sectionId !== p.sectionId)
      parts.push(fill(tr("rt.extra"), { section: n.section(e.sectionId) }));
    return parts.join(" · ") || undefined;
  };

  const hidden = p.day.hiddenLab;
  const hiddenNote =
    hidden.length === 1
      ? fill(tr("rt.hiddenOne"), {
          g: n.labGroup(hidden[0]!.labGroupId),
          time: time(hidden[0]!.start),
        })
      : hidden.length > 1
        ? fill(tr("rt.hiddenMany"), { n: hidden.length })
        : null;

  return (
    <div className="flex flex-col gap-3">
      {p.day.entries.length === 0 ? (
        <EmptyState
          icon="coffee"
          title={tr(p.isToday ? "rt.offDayTitle" : "rt.noClassesDay")}
          body={tr(p.isToday ? "rt.offDayBody" : "rt.freeDayBody")}
        />
      ) : null}

      {p.day.entries.map((e, idx) => {
        const gap = gaps.find((g) => g.end === e.start);
        const code = n.courseCode(e.courseId);
        const type = String(n.course(e.courseId)?.type ?? "");
        const teacher = n.teacherInitial(e.facultyId);
        const room = n.room(e.roomId);
        const l = p.live.get(e.key);
        return (
          <Fragment key={e.key}>
            {gap ? (
              <FreeTimeBlock
                label={tr("rt.freeTime")}
                range={`${time(gap.start)} – ${time(gap.end)}`}
                duration={formatDuration(gap.minutes, locale)}
              />
            ) : null}
            <ClassCard
              start={time(e.start)}
              end={time(e.end)}
              title={n.courseTitle(e.courseId)}
              meta={[code, type ? tr(`course.type.${type}` as MessageKey) : ""]
                .filter(Boolean)
                .join(" · ")}
              teacher={teacher || "—"}
              room={room || "—"}
              teacherLabel={fill(tr("rt.teacherA11y"), { x: teacher })}
              roomLabel={fill(tr("rt.roomA11y"), { x: room })}
              badge={e.labGroupId ? n.labGroup(e.labGroupId) : undefined}
              colorIndex={colors[idx] ?? 0}
              status={status(e)}
              cancelled={e.status === "cancelled"}
              live={l?.kind === "now" ? "ongoing" : l?.kind === "ended" ? "ended" : undefined}
              liveLabel={
                l?.kind === "now"
                  ? tr("rt.ongoing")
                  : l?.kind === "ended"
                    ? tr("rt.ended")
                    : undefined
              }
              progress={
                l?.kind === "now"
                  ? {
                      value: l.minutesPassed / l.total,
                      passed: fill(tr("rt.passed"), {
                        m: formatDuration(l.minutesPassed, locale),
                      }),
                      left: fill(tr("rt.left"), { m: formatDuration(l.minutesLeft, locale) }),
                    }
                  : undefined
              }
              onClick={() => p.onOpen(e)}
              onTeacher={e.facultyId ? () => p.onTeacher(e.facultyId!) : undefined}
              onRoom={e.roomId ? () => p.onRoom(e.roomId!) : undefined}
            />
          </Fragment>
        );
      })}

      {p.day.movedAway.map((m) => {
        const course = p.courseOfSlot(m.classSlotId);
        return (
          <p key={m.exceptionId} className="text-center font-body text-small text-text-muted">
            {fill(tr("rt.movedAway"), {
              course: course ? n.courseCode(course) : "",
              when: [m.toDate ? shortDate(m.toDate, locale) : "", m.toStart ? time(m.toStart) : ""]
                .filter(Boolean)
                .join(" "),
            })}
          </p>
        );
      })}

      {hiddenNote || p.day.entries.length ? (
        <p className="text-center font-body text-small text-text-muted">
          {[hiddenNote, p.day.entries.length ? tr("rt.tapHint") : null].filter(Boolean).join(" · ")}
        </p>
      ) : null}
    </div>
  );
}
