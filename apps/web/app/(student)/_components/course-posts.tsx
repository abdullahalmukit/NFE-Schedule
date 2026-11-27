"use client";
/** Exams, deadlines and notices posted for a course in one section (N-3, N-5). */
import { localDigits, str, type MessageKey, type RoutineLocal } from "@nfe/core";
import { Card } from "@nfe/ui/web";
import { useStudent } from "@/lib/offline/student-context";
import { EventRow } from "./event-row";

export function CoursePosts(p: {
  local: RoutineLocal;
  courseId: string;
  sectionId: string;
  labGroupId: string | null;
  /** Show exams and deadlines from this date on. */
  from: string;
}) {
  const { tr, locale } = useStudent();
  const events = p.local.events
    .filter(
      (e) =>
        e.course_id === p.courseId &&
        e.section_id === p.sectionId &&
        (!e.lab_group_id || e.lab_group_id === p.labGroupId) &&
        e.date >= p.from,
    )
    .sort((a, b) => a.date.localeCompare(b.date));
  const now = new Date().toISOString();
  const notices = p.local.notices.filter(
    (x) =>
      x.course_id === p.courseId &&
      (!x.section_id || x.section_id === p.sectionId) &&
      (!x.lab_group_id || x.lab_group_id === p.labGroupId) &&
      (!x.expires_at || str(x.expires_at) >= now),
  );
  return (
    <section className="flex flex-col gap-2">
      <h2 className="font-body text-heading font-semibold">{tr("cs.posts")}</h2>
      {events.length || notices.length ? (
        <Card padding="md">
          {events.map((e, i) => {
            const [, m, d] = e.date.split("-").map(Number);
            return (
              <EventRow
                key={e.id}
                border={i > 0}
                month={tr(`monthShort.${m}` as MessageKey).toUpperCase()}
                day={localDigits(String(d).padStart(2, "0"), locale)}
                title={e.title}
                meta=""
                pills={e.in_class_time ? [{ label: tr("home.inClassTime"), tone: "warning" }] : []}
              />
            );
          })}
          {notices.map((x, i) => (
            <div
              key={str(x.id)}
              className={`flex flex-col gap-1 py-3 ${events.length || i ? "border-t border-border" : ""}`}
            >
              <p className="font-body text-body font-semibold">{str(x.title)}</p>
              <p className="line-clamp-3 font-body text-small text-text-muted">{str(x.body)}</p>
            </div>
          ))}
        </Card>
      ) : (
        <p className="font-body text-small text-text-muted">{tr("cs.noPosts")}</p>
      )}
    </section>
  );
}
