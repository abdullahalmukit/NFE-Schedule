"use client";
/**
 * N-9 Room (RM-2): building, number, floor, type, capacity; the day's
 * timeline with the classes held there and the free stretches; the week.
 * `?date=` picks the day (default today).
 */
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { useMemo } from "react";
import {
  courseColorIndex,
  dateLine,
  fill,
  formatDuration,
  formatTime,
  localDigits,
  localIsoDate,
  roomTimeline,
  roomUsesOn,
  weekClassesOf,
  type MessageKey,
  type RoomUse,
} from "@nfe/core";
import { Card, ClassRow, FreeTimeBlock, Pill, SectionHeader } from "@nfe/ui/web";
import { useStudent } from "@/lib/offline/student-context";
import { useRoutineData, useSettings } from "@/lib/offline/use-local";
import { PageHeader } from "../../_components/page-header";
import { WeekList } from "../../_components/week-list";

const STATUS: Partial<Record<RoomUse["status"], MessageKey>> = {
  makeup: "rm.makeup",
  moved_here: "rm.moved",
  room_changed: "rm.changed",
};

export function RoomView() {
  const { tr, locale } = useStudent();
  const router = useRouter();
  const { id } = useParams<{ id: string }>();
  const params = useSearchParams();
  const setting = useSettings();
  const local = useRoutineData();
  const n = local.names;
  const week = setting("week");
  const dayNames = locale === "bn" ? week.day_names_bn : week.day_names_en;
  const today = localIsoDate(new Date());
  const date = params.get("date") || today;
  const room = local.rooms.find((r) => r.id === id);

  const timeline = useMemo(() => {
    if (!local.data) return [];
    const uses = roomUsesOn(local.data, date, (s) => n.batchOfSection(s)).get(id) ?? [];
    return roomTimeline(uses, local.data.timeSlots);
  }, [local.data, n, date, id]);
  const held = timeline.filter((i) => i.kind === "busy").length;
  const weekList = useMemo(
    () => (local.data ? weekClassesOf(local.data, "room", id, today) : []),
    [local.data, id, today],
  );
  const facts = room
    ? [
        room.buildingName && room.buildingName !== room.building ? room.buildingName : "",
        room.floor != null ? fill(tr("rm.floorN"), { n: localDigits(room.floor, locale) }) : "",
        tr(`room.type.${room.type}` as MessageKey),
        room.capacity != null
          ? fill(tr("rm.capacityN"), { n: localDigits(room.capacity, locale) })
          : "",
      ].filter(Boolean)
    : [];
  const time = (v: string) => formatTime(v, "file", locale);

  return (
    <>
      <PageHeader title={tr("rm.room")} />
      {!room ? (
        local.loaded ? (
          <Card>
            <p className="font-body text-body text-text-muted">{tr("rm.notFound")}</p>
          </Card>
        ) : null
      ) : (
        <>
          <div className="flex flex-col gap-1">
            <p className="font-body text-small text-text-muted">{room.building}</p>
            <h2 className="font-display text-display font-bold">{room.number}</h2>
            <div className="flex flex-wrap items-center gap-2">
              {room.type === "lab" ? <Pill label={tr("rm.lab")} tone="info" size="sm" /> : null}
              <span className="font-body text-body text-text-muted">{facts.join(" · ")}</span>
            </div>
          </div>

          <section className="flex flex-col gap-2">
            <SectionHeader
              title={dateLine(date, locale, dayNames)}
              meta={fill(tr("wk.count"), { n: localDigits(held, locale) })}
            />
            {timeline.length ? (
              <div className="flex flex-col gap-2">
                {timeline.map((item) =>
                  item.kind === "busy" ? (
                    <ClassRow
                      key={item.use.key}
                      time={time(item.use.start)}
                      title={n.courseTitle(item.use.courseId)}
                      meta={[
                        n.courseCode(item.use.courseId),
                        n.slotGroup({
                          section_id: item.use.sectionId,
                          lab_group_id: item.use.labGroupId,
                        }),
                        n.teacherInitial(item.use.facultyId),
                        STATUS[item.use.status] ? tr(STATUS[item.use.status]!) : "",
                      ]
                        .filter(Boolean)
                        .join(" · ")}
                      colorIndex={courseColorIndex(n.courseCode(item.use.courseId))}
                      onClick={() => router.push(`/course/${item.use.courseId}`)}
                    />
                  ) : (
                    <FreeTimeBlock
                      key={`free-${item.start}`}
                      label={tr("rm.freeSlot")}
                      range={`${time(item.start)} – ${time(item.end)}`}
                      duration={formatDuration(item.minutes, locale)}
                    />
                  ),
                )}
              </div>
            ) : (
              <Card>
                <p className="font-body text-body text-text-muted">
                  {tr(local.data ? "rt.noVersion" : "rt.noSemester")}
                </p>
              </Card>
            )}
          </section>

          <WeekList week={weekList} labelOf={(s) => n.slotGroup(s)} own={local.own} />
        </>
      )}
    </>
  );
}
