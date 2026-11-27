"use client";
/**
 * N-5 Course (RT-11): title, code, credit, type, the student's sessions this
 * week, the sections teaching it with their teachers, and the course's posts.
 */
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useMemo } from "react";
import {
  courseColorIndex,
  courseSections,
  fill,
  formatTime,
  localDigits,
  localIsoDate,
  routineFor,
  shortDate,
  str,
  weekDates,
  type MessageKey,
} from "@nfe/core";
import { Card, ClassRow, SectionHeader } from "@nfe/ui/web";
import { useStudent } from "@/lib/offline/student-context";
import { useRoutineData, useSettings } from "@/lib/offline/use-local";
import { CoursePosts } from "../../_components/course-posts";
import { DetailRows } from "../../_components/detail-rows";
import { PageHeader } from "../../_components/page-header";

export default function CoursePage() {
  const { tr, locale } = useStudent();
  const router = useRouter();
  const { id } = useParams<{ id: string }>();
  const setting = useSettings();
  const local = useRoutineData();
  const n = local.names;
  const today = localIsoDate(new Date());
  const startDay = setting("week").start_day;
  const own = local.own;
  const course = n.course(id);
  const type = str(course?.type);
  const credit = course?.credit;
  const time = (v: string) => formatTime(v, "file", locale);

  const sessions = useMemo(() => {
    if (!local.data || !own) return [];
    return weekDates(today, startDay).flatMap((date) =>
      routineFor(local.data!, own, date)
        .entries.filter((e) => e.courseId === id)
        .map((entry) => ({ date, entry })),
    );
  }, [local.data, own, id, today, startDay]);
  const sections = useMemo(
    () => (local.data ? courseSections(local.data, id, today, (s) => n.section(s)) : []),
    [local.data, id, today, n],
  );
  // Posts are for the student's section of this course: own, or the extra enrolment's.
  const postSection =
    own &&
    (sections.some((s) => s.sectionId === own.sectionId)
      ? { sectionId: own.sectionId, labGroupId: own.labGroupId }
      : (own.extra ?? [])
          .filter((x) => x.course_id === id)
          .map((x) => ({ sectionId: x.section_id, labGroupId: x.lab_group_id }))[0]);

  return (
    <>
      <PageHeader title={tr("wk.course")} />
      {!course ? (
        local.loaded ? (
          <Card>
            <p className="font-body text-body text-text-muted">{tr("course.notFound")}</p>
          </Card>
        ) : null
      ) : (
        <>
          <h2 className="font-display text-title font-bold">{n.courseTitle(id)}</h2>
          <DetailRows
            rows={[
              { label: tr("cs.code"), value: n.courseCode(id) },
              ...(credit != null && credit !== ""
                ? [{ label: tr("cs.credit"), value: localDigits(String(credit), locale) }]
                : []),
              ...(type
                ? [{ label: tr("cs.type"), value: tr(`course.type.${type}` as MessageKey) }]
                : []),
            ]}
          />

          {own ? (
            <section className="flex flex-col gap-2">
              <SectionHeader title={tr("course.yourWeek")} />
              {sessions.length ? (
                <Card padding="md">
                  {sessions.map(({ date, entry }, i) => (
                    <div
                      key={`${date}-${entry.key}`}
                      className={i ? "border-t border-border" : undefined}
                    >
                      <ClassRow
                        time={time(entry.start)}
                        title={shortDate(date, locale)}
                        meta={[
                          entry.status === "cancelled" ? tr("home.cancelled") : null,
                          n.teacherInitial(entry.facultyId),
                          n.room(entry.roomId),
                          entry.labGroupId ? n.labGroup(entry.labGroupId) : null,
                        ]
                          .filter(Boolean)
                          .join(" · ")}
                        colorIndex={courseColorIndex(n.courseCode(id))}
                        onClick={() => router.push(`/routine?date=${date}`)}
                      />
                    </div>
                  ))}
                </Card>
              ) : (
                <p className="font-body text-small text-text-muted">{tr("course.noneYours")}</p>
              )}
            </section>
          ) : null}

          <section className="flex flex-col gap-2">
            <SectionHeader title={tr("course.sections")} />
            {sections.length ? (
              <Card padding="md">
                {sections.map((s, i) => (
                  <div
                    key={s.sectionId}
                    className={`flex flex-col gap-1 py-3 ${i ? "border-t border-border" : ""}`}
                  >
                    <div className="flex justify-between gap-3">
                      <Link
                        href={`/routine?section=${s.sectionId}&lab=`}
                        className="font-body text-body font-semibold text-accent"
                      >
                        {n.section(s.sectionId)}
                      </Link>
                      <span className="font-body text-small text-text-muted">
                        {fill(tr("course.perWeek"), { n: localDigits(s.classesPerWeek, locale) })}
                      </span>
                    </div>
                    <div className="flex flex-wrap gap-x-3 gap-y-1">
                      {s.facultyIds.map((f) => (
                        <Link
                          key={f}
                          href={`/teacher/${f}`}
                          className="font-body text-small text-accent"
                        >
                          {[n.teacherInitial(f), str(n.teacher(f)?.full_name)]
                            .filter(Boolean)
                            .join(" · ")}
                        </Link>
                      ))}
                    </div>
                  </div>
                ))}
              </Card>
            ) : (
              <p className="font-body text-small text-text-muted">{tr("course.notOffered")}</p>
            )}
          </section>

          {postSection ? (
            <CoursePosts
              local={local}
              courseId={id}
              sectionId={postSection.sectionId}
              labGroupId={postSection.labGroupId}
              from={today}
            />
          ) : null}
        </>
      )}
    </>
  );
}
