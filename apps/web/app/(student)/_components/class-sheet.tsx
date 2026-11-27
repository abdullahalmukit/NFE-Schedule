"use client";
/**
 * N-3 class sheet on the web: course details, teacher (→ Teacher), room
 * (→ Room), section (→ that section's routine), "Mark attended / missed" for
 * the student's own classes that took place (ME-2), the course's posts and
 * "Report wrong information" (ME-6).
 */
import { useRouter } from "next/navigation";
import {
  canMark,
  classKeyOf,
  formatTime,
  localDigits,
  localIsoDate,
  marksByClass,
  str,
  type AttendanceRecord,
  type MessageKey,
  type RoutineEntry,
  type RoutineLocal,
} from "@nfe/core";
import { Button } from "@nfe/ui/web";
import { setMark } from "@/lib/offline/mark";
import { useStudent } from "@/lib/offline/student-context";
import { useTables } from "@/lib/offline/use-local";
import { CoursePosts } from "./course-posts";
import { DetailRows, type DetailRow } from "./detail-rows";
import { MarkButtons } from "./mark-buttons";
import { ReportForm } from "./report-form";
import { Sheet } from "./sheet";

export function ClassSheet(p: {
  entry: RoutineEntry | null;
  date: string;
  local: RoutineLocal;
  onClose: () => void;
}) {
  const { tr, locale, stage, userId } = useStudent();
  const router = useRouter();
  const records = useTables(["attendance_records"]);
  const { entry, date, local } = p;
  const n = local.names;
  const go = (href: string) => {
    p.onClose();
    router.push(href);
  };

  const content = () => {
    if (!entry) return null;
    const course = n.course(entry.courseId);
    const teacher = n.teacher(entry.facultyId);
    const type = str(course?.type);
    const credit = course?.credit;
    const me = stage === "ready" ? userId : null;
    const markable = me ? canMark(entry, local.own, date, localIsoDate(new Date())) : false;
    const mark = markable
      ? (marksByClass((records?.attendance_records ?? []) as unknown as AttendanceRecord[]).get(
          `${classKeyOf(entry)}|${date}`,
        )?.status ?? null)
      : null;
    const rows: DetailRow[] = [
      {
        label: tr("cs.code"),
        value: n.courseCode(entry.courseId),
        onClick: () => go(`/course/${entry.courseId}`),
      },
      ...(credit != null && credit !== ""
        ? [{ label: tr("cs.credit"), value: localDigits(String(credit), locale) }]
        : []),
      ...(type ? [{ label: tr("cs.type"), value: tr(`course.type.${type}` as MessageKey) }] : []),
      {
        label: tr("cs.time"),
        value: `${formatTime(entry.start, "file", locale)} – ${formatTime(entry.end, "file", locale)}`,
      },
      ...(entry.facultyId
        ? [
            {
              label: tr("cs.teacher"),
              value: [str(teacher?.initial), str(teacher?.full_name)].filter(Boolean).join(" · "),
              onClick: () => go(`/teacher/${entry.facultyId}`),
            },
          ]
        : []),
      ...(entry.roomId
        ? [
            {
              label: tr("cs.room"),
              value: n.room(entry.roomId),
              onClick: () => go(`/room/${entry.roomId}?date=${date}`),
            },
          ]
        : []),
      {
        label: tr("cs.section"),
        value: n.section(entry.sectionId),
        onClick: () => go(`/routine?section=${entry.sectionId}&lab=${entry.labGroupId ?? ""}`),
      },
      ...(entry.labGroupId
        ? [{ label: tr("cs.labGroup"), value: n.labGroup(entry.labGroupId) }]
        : []),
      ...(entry.note ? [{ label: tr("cs.note"), value: entry.note }] : []),
    ];
    return (
      <>
        <h2 className="font-display text-title font-bold">{n.courseTitle(entry.courseId)}</h2>
        <DetailRows rows={rows} />
        {markable && me ? (
          <div className="flex flex-col gap-2">
            <p className="font-body text-small font-semibold text-text-muted">
              {tr("cs.attendance")}
            </p>
            <MarkButtons
              value={mark === "cancelled" ? null : mark}
              onChange={(s) => void setMark(me, entry, date, s)}
            />
            <p className="font-body text-caption text-text-muted">{tr("cs.markHelp")}</p>
          </div>
        ) : null}
        <CoursePosts
          local={local}
          courseId={entry.courseId}
          sectionId={entry.sectionId}
          labGroupId={entry.labGroupId}
          from={date}
        />
        <Button
          label={tr("cs.allClasses")}
          variant="secondary"
          onClick={() => go(`/course/${entry.courseId}`)}
        />
        {me ? (
          <ReportForm
            key={`${entry.key}|${date}`}
            entry={entry}
            date={date}
            local={local}
            userId={me}
          />
        ) : null}
      </>
    );
  };

  return (
    <Sheet open={Boolean(entry)} label={tr("cs.close")} onClose={p.onClose}>
      {content()}
    </Sheet>
  );
}
