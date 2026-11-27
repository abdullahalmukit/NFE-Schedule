"use client";
/** N-11 Attendance tracker (ME-2): per-course percentage bars; click → dated list. */
import Link from "next/link";
import { fill, localDigits, shortDate } from "@nfe/core";
import { Card } from "@nfe/ui/web";
import { useAttendance } from "@/lib/offline/use-attendance";
import { useStudent } from "@/lib/offline/student-context";
import { PageHeader } from "../_components/page-header";

/** Below this share of attended classes the bar turns amber. */
const LOW_PERCENT = 75;

export default function AttendancePage() {
  const { tr, locale } = useStudent();
  const a = useAttendance();
  const n = a.local.names;
  const courses = [...a.courses].sort((x, y) =>
    n.courseCode(x.courseId).localeCompare(n.courseCode(y.courseId), undefined, { numeric: true }),
  );

  const body = () => {
    if (!a.local.loaded) return null;
    if (!a.userId || !a.local.own) {
      return (
        <Card>
          <p className="font-body text-body text-text-muted">{tr("at.guest")}</p>
        </Card>
      );
    }
    if (!courses.length) {
      return (
        <Card>
          <p className="font-body text-body text-text-muted">{tr("at.none")}</p>
        </Card>
      );
    }
    return (
      <div className="flex flex-col gap-3">
        {courses.map((c) => {
          const pct = c.percent;
          const low = pct !== null && pct < LOW_PERCENT;
          return (
            <Link
              key={c.courseId}
              href={`/attendance/${c.courseId}`}
              className="flex flex-col gap-2 rounded-card bg-surface p-4 hover:bg-surface-raised"
            >
              <span className="flex items-baseline gap-2">
                <span className="flex min-w-0 flex-1 flex-col">
                  <span className="font-body text-body font-semibold">
                    {n.courseCode(c.courseId)}
                  </span>
                  <span className="truncate font-body text-small text-text-muted">
                    {n.courseTitle(c.courseId)}
                  </span>
                </span>
                <span
                  className={`font-display text-title font-bold ${pct === null ? "text-text-muted" : low ? "text-warning" : "text-accent"}`}
                >
                  {pct === null ? "–" : `${localDigits(pct, locale)}%`}
                </span>
              </span>
              <span className="h-2 overflow-hidden rounded bg-surface-raised">
                <span
                  className={`block h-2 ${low ? "bg-warning" : "bg-accent"}`}
                  style={{ width: `${pct ?? 0}%` }}
                />
              </span>
              <span className="font-body text-small text-text-muted">
                {[
                  c.attended + c.missed
                    ? fill(tr("at.counts"), {
                        a: localDigits(c.attended, locale),
                        m: localDigits(c.missed, locale),
                      })
                    : tr("at.noMarks"),
                  c.unmarked ? fill(tr("at.unmarked"), { n: localDigits(c.unmarked, locale) }) : "",
                ]
                  .filter(Boolean)
                  .join(" · ")}
              </span>
            </Link>
          );
        })}
      </div>
    );
  };

  return (
    <>
      <PageHeader title={tr("at.title")} />
      <div className="flex flex-col gap-1">
        <p className="font-body text-body text-text-muted">{tr("at.subtitle")}</p>
        {a.userId && a.local.own ? (
          <p className="font-body text-small text-text-muted">
            {fill(tr("at.since"), { date: shortDate(a.from, locale) })}
          </p>
        ) : null}
      </div>
      {body()}
    </>
  );
}
