"use client";
/** N-11 detail: the course's past classes, newest first, each with Attended / Missed. */
import { useParams } from "next/navigation";
import { fill, formatTime, localDigits, shortDate } from "@nfe/core";
import { Card } from "@nfe/ui/web";
import { setMark } from "@/lib/offline/mark";
import { useAttendance } from "@/lib/offline/use-attendance";
import { useStudent } from "@/lib/offline/student-context";
import { MarkButtons } from "../../_components/mark-buttons";
import { PageHeader } from "../../_components/page-header";

export default function CourseAttendancePage() {
  const { tr, locale } = useStudent();
  const { course } = useParams<{ course: string }>();
  const a = useAttendance(course);
  const n = a.local.names;
  const total = a.courses[0];
  const userId = a.userId;

  return (
    <>
      <PageHeader title={tr("at.title")} />
      <div className="flex flex-col gap-1">
        <h2 className="font-display text-title font-bold">{n.courseCode(course)}</h2>
        <p className="font-body text-body text-text-muted">{n.courseTitle(course)}</p>
        {total ? (
          <p className="font-body text-body font-semibold text-accent">
            {[
              total.percent === null ? "" : `${localDigits(total.percent, locale)}%`,
              fill(tr("at.counts"), {
                a: localDigits(total.attended, locale),
                m: localDigits(total.missed, locale),
              }),
            ]
              .filter(Boolean)
              .join(" · ")}
          </p>
        ) : null}
      </div>
      {userId && a.past.length ? (
        <div className="flex flex-col gap-3">
          {a.past.map((p) => (
            <Card key={`${p.entry.key}|${p.date}`}>
              <div className="flex flex-col gap-2.5">
                <p className="font-body text-body font-semibold">
                  {shortDate(p.date, locale)} · {formatTime(p.entry.start, "file", locale)}
                </p>
                <MarkButtons
                  value={p.mark}
                  onChange={(s) => void setMark(userId, p.entry, p.date, s)}
                />
              </div>
            </Card>
          ))}
        </div>
      ) : (
        <Card>
          <p className="font-body text-body text-text-muted">
            {tr(userId ? "at.none" : "at.guest")}
          </p>
        </Card>
      )}
    </>
  );
}
