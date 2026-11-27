"use client";
/**
 * Screen 4 Teacher (FAC-1): photo or initial, name, designation, department,
 * Call / Email (only what the teacher's contact visibility shows), office
 * room, consultation hours, "Teaches you" and this week's classes by day.
 */
import { useParams } from "next/navigation";
import { useMemo } from "react";
import {
  emailLink,
  fill,
  formatTime,
  localIsoDate,
  phoneLink,
  str,
  teachesStudent,
  weekClassesOf,
} from "@nfe/core";
import { Card, TeacherHeader, TeachesYouCard } from "@nfe/ui/web";
import { facultyPhotoUrl } from "@/lib/offline/photo";
import { useStudent } from "@/lib/offline/student-context";
import { useRoutineData, useSettings } from "@/lib/offline/use-local";
import { DetailRows } from "../../_components/detail-rows";
import { PageHeader } from "../../_components/page-header";
import { WeekList } from "../../_components/week-list";

export default function TeacherPage() {
  const { tr, locale } = useStudent();
  const { id } = useParams<{ id: string }>();
  const setting = useSettings();
  const local = useRoutineData();
  const n = local.names;
  const week = setting("week");
  const dayNames = locale === "bn" ? week.day_names_bn : week.day_names_en;
  const today = localIsoDate(new Date());
  const row = n.teacher(id);

  const classes = useMemo(
    () => (local.data ? weekClassesOf(local.data, "teacher", id, today) : []),
    [local.data, id, today],
  );
  const mine = useMemo(
    () => (local.data && local.own ? teachesStudent(local.data, local.own, id, today) : []),
    [local.data, local.own, id, today],
  );
  const time = (v: string) => formatTime(v, "file", locale);
  const tel = phoneLink(str(row?.phone));
  const mail = emailLink(str(row?.email));
  const info = [
    ...(str(row?.office_room)
      ? [{ label: tr("teacher.office"), value: str(row?.office_room) }]
      : []),
    ...(str(row?.consultation_hours)
      ? [{ label: tr("teacher.consult"), value: str(row?.consultation_hours) }]
      : []),
  ];

  return (
    <>
      <PageHeader title={tr("wk.teacher")} />
      {!row ? (
        local.loaded ? (
          <Card>
            <p className="font-body text-body text-text-muted">{tr("teacher.notFound")}</p>
          </Card>
        ) : null
      ) : (
        <>
          <TeacherHeader
            initial={str(row.initial)}
            name={str(row.full_name) || str(row.initial)}
            designation={str(row.designation)}
            department={
              row.is_guest === true
                ? [n.department(str(row.department)), tr("dir.guest")].filter(Boolean).join(" · ")
                : n.department(str(row.department))
            }
            imageUrl={facultyPhotoUrl(row)}
            callLabel={tel ? tr("teacher.call") : undefined}
            emailLabel={mail ? tr("teacher.email") : undefined}
            onCall={tel ? () => window.open(tel, "_self") : undefined}
            onEmail={mail ? () => window.open(mail, "_self") : undefined}
          />
          <DetailRows rows={info} />
          {mine.map(({ day, item }) => (
            <TeachesYouCard
              key={item.slot.id}
              caption={tr("teacher.teachesYou").toUpperCase()}
              title={[
                n.courseCode(item.slot.course_id),
                item.slot.lab_group_id
                  ? fill(tr("teacher.labGroup"), { g: n.labGroup(item.slot.lab_group_id) })
                  : null,
              ]
                .filter(Boolean)
                .join(" · ")}
              detail={[
                `${dayNames[day] ?? ""} ${time(item.start)} – ${time(item.end)}`,
                n.room(item.slot.room_id),
              ]
                .filter(Boolean)
                .join(" · ")}
            />
          ))}
          <WeekList week={classes} labelOf={(s) => n.slotGroup(s)} own={local.own} />
        </>
      )}
    </>
  );
}
