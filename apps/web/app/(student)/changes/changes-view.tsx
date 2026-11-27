"use client";
/**
 * N-16 "What changed" (RT-8): the student's own classes in a version against
 * the version before it, grouped by day. `?version=` picks the version
 * (default: the one in effect today). Needs both versions in this browser.
 */
import { useRouter, useSearchParams } from "next/navigation";
import { useMemo } from "react";
import {
  courseColorIndex,
  fill,
  formatTime,
  localDigits,
  localIsoDate,
  previousVersion,
  shortDate,
  studentChanges,
  versionInEffectFor,
  type ClassSlotRow,
  type MessageKey,
  type SlotChange,
} from "@nfe/core";
import { Button, Card, ClassRow, SectionHeader } from "@nfe/ui/web";
import { useStudent } from "@/lib/offline/student-context";
import { useRoutineData, useSettings } from "@/lib/offline/use-local";
import { PageHeader } from "../_components/page-header";

export function ChangesView() {
  const { tr, locale } = useStudent();
  const router = useRouter();
  const params = useSearchParams();
  const setting = useSettings();
  const local = useRoutineData();
  const n = local.names;
  const week = setting("week");
  const dayNames = locale === "bn" ? week.day_names_bn : week.day_names_en;
  const versionParam = params.get("version");

  const current = local.data
    ? (local.versions.find((v) => v.id === versionParam) ??
      versionInEffectFor(local.versions, local.data.semesterId, localIsoDate(new Date())))
    : null;
  const previous = current ? previousVersion(local.versions, current) : null;
  const hasPreviousRows = Boolean(
    previous && local.data?.slots.some((s) => s.version_id === previous.id),
  );
  const own = local.own;
  const days = useMemo(
    () =>
      local.data && own && current && previous && hasPreviousRows
        ? studentChanges(local.data, own, previous.id, current.id)
        : [],
    [local.data, own, current, previous, hasPreviousRows],
  );
  const slotsById = useMemo(
    () => new Map((local.data?.timeSlots ?? []).map((s) => [s.id, s])),
    [local.data],
  );
  const startOf = (s: ClassSlotRow) => slotsById.get(s.time_slot_id)?.start_time.slice(0, 5) ?? "";
  const time = (v: string) => (v ? formatTime(v, "file", locale) : "");
  const section = own ? n.section(own.sectionId) : "";

  const describe = (c: SlotChange) => {
    const b = c.before;
    const a = c.after;
    const parts = [tr(`ch.${c.kind}` as MessageKey)];
    if (c.kind === "added" && a) parts.push(n.teacherInitial(a.faculty_id), n.room(a.room_id));
    if ((c.kind === "removed" || c.fields.includes("day") || c.fields.includes("time")) && b) {
      parts.push(
        c.kind === "changed"
          ? fill(tr("ch.timeWas"), { time: time(startOf(b)) })
          : fill(tr("ch.from"), {
              day: tr(`dayShort.${b.day}` as MessageKey),
              time: time(startOf(b)),
            }),
      );
    }
    if (c.fields.includes("faculty") && b)
      parts.push(fill(tr("ch.teacherWas"), { x: n.teacherInitial(b.faculty_id) || "—" }));
    if (c.fields.includes("room") && b)
      parts.push(fill(tr("ch.roomWas"), { x: n.room(b.room_id) || "—" }));
    return parts.filter(Boolean).join(" · ");
  };

  const note = (key: MessageKey, vars?: Record<string, string>) => (
    <Card>
      <p className="font-body text-body text-text-muted">{vars ? fill(tr(key), vars) : tr(key)}</p>
    </Card>
  );
  const body = () => {
    if (!local.loaded) return null;
    if (!own) return note("rt.pickSection");
    if (!current) return note(local.data ? "rt.noVersion" : "rt.noSemester");
    if (!previous || !hasPreviousRows) return note("ch.noPrevious");
    if (!days.length) return note("ch.none", { section });
    return days.map((d) => (
      <section key={d.day} className="flex flex-col gap-2">
        <SectionHeader title={dayNames[d.day] ?? ""} />
        <Card padding="md">
          {d.changes.map((c, i) => {
            const s = (c.after ?? c.before)!;
            return (
              <div key={`${c.kind}-${s.id}`} className={i ? "border-t border-border" : undefined}>
                <ClassRow
                  time={time(startOf(s))}
                  title={n.courseTitle(s.course_id)}
                  meta={describe(c)}
                  colorIndex={courseColorIndex(n.courseCode(s.course_id))}
                />
              </div>
            );
          })}
        </Card>
      </section>
    ));
  };

  return (
    <>
      <PageHeader title={tr("ch.title")} />
      {current ? (
        <div className="flex flex-col gap-1">
          <p className="font-body text-body text-text-muted">
            {fill(tr("ch.subtitle"), {
              v: localDigits(current.label, locale),
              date: current.effective_from ? shortDate(current.effective_from, locale) : "",
              section,
            })}
          </p>
          {previous && hasPreviousRows ? (
            <p className="font-body text-small text-text-muted">
              {fill(tr("ch.versus"), { v: localDigits(previous.label, locale) })}
            </p>
          ) : null}
        </div>
      ) : null}
      {body()}
      <Button
        label={tr("ch.openRoutine")}
        variant="secondary"
        onClick={() => router.push("/routine")}
      />
    </>
  );
}
