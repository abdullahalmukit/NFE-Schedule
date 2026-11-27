"use client";
/** "This week" by day (mockup 4): the classes of a teacher, course, room or section. */
import {
  fill,
  formatTime,
  isStudentSlot,
  localDigits,
  type ClassSlotRow,
  type MessageKey,
  type Student,
  type WeekItem,
} from "@nfe/core";
import { Card, SectionHeader, WeekScheduleRow } from "@nfe/ui/web";
import { useStudent } from "@/lib/offline/student-context";

export function WeekList(p: {
  week: { day: number; items: WeekItem[] }[];
  labelOf: (slot: ClassSlotRow) => string;
  own: Student | null;
}) {
  const { tr, locale } = useStudent();
  const total = p.week.reduce((s, d) => s + d.items.length, 0);
  return (
    <section className="flex flex-col gap-2">
      <SectionHeader
        title={tr("wk.thisWeek")}
        meta={fill(tr("wk.count"), { n: localDigits(total, locale) })}
      />
      {p.week.length ? (
        <div>
          {p.week.map((d) => (
            <WeekScheduleRow
              key={d.day}
              day={tr(`dayShort.${d.day}` as MessageKey)}
              items={d.items.map((it) => ({
                time: formatTime(it.start, "file", locale),
                label: p.labelOf(it.slot),
                highlight: p.own ? isStudentSlot(it.slot, p.own) : false,
              }))}
            />
          ))}
        </div>
      ) : (
        <Card>
          <p className="font-body text-body text-text-muted">{tr("wk.none")}</p>
        </Card>
      )}
    </section>
  );
}
