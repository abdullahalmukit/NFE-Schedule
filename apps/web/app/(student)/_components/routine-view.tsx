"use client";
/**
 * Routine on the web: screen 3 (daily) and N-2 (weekly) for the student's own
 * class (or `?section=&lab=`, RT-4), from the local data like the phone (RT-2,
 * RT-3, RT-6, RT-7).
 * `?date=` and `?view=weekly` open a day or the week (Home's "Full week").
 * Choosing a section, search, the class sheet and "What changed" come with
 * web-student-pages.
 */
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  addDays,
  changedSlotIds,
  dateLine,
  dayIndexOfDate,
  fill,
  liveStates,
  localDigits,
  localIsoDate,
  localTime,
  routineFor,
  sectionColorMap,
  shortDate,
  str,
  weekDates,
  type MessageKey,
  type RoutineEntry,
} from "@nfe/core";
import {
  Card,
  DateStrip,
  gradientBg,
  IconButton,
  SegmentedControl,
  TEXT_GRADIENT,
} from "@nfe/ui/web";
import { useStudent } from "@/lib/offline/student-context";
import { useRoutineData, useSettings } from "@/lib/offline/use-local";
import { useNow } from "@/lib/offline/use-now";
import { ClassSheet } from "./class-sheet";
import { DayView } from "./day-view";
import { FreshnessLabel } from "./freshness-label";
import { WeekGrid } from "./week-grid";

type Mode = "daily" | "weekly";

export function RoutineView() {
  const { locale, tr, refresh, syncing } = useStudent();
  const params = useSearchParams();
  const router = useRouter();
  const [open, setOpen] = useState<{ entry: RoutineEntry; date: string } | null>(null);
  const setting = useSettings();
  const local = useRoutineData();
  const now = useNow();
  const today = localIsoDate(now);
  const [date, setDate] = useState(params.get("date") || today);
  // RT-10: swipe (touch) or drag (mouse) the day sideways to move a day, as on
  // the phone; a drag never opens the class under the pointer.
  const swipe = useRef<{ x: number; y: number } | null>(null);
  const dragged = useRef(false);
  const [mode, setMode] = useState<Mode>(params.get("view") === "weekly" ? "weekly" : "daily");

  // ← / → on a keyboard: a day (Daily) or a week (Weekly), not while typing or a sheet is open.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (open || e.altKey || e.ctrlKey || e.metaKey) return;
      if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
      const el = e.target as HTMLElement | null;
      if (el && (el.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName))) return;
      const step = mode === "weekly" ? 7 : 1;
      setDate((d) => addDays(d, e.key === "ArrowRight" ? step : -step));
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, mode]);

  const week = setting("week");
  const department = setting("department");
  const deptName = locale === "bn" ? department.name_bn : department.name_en;
  const dayNames = locale === "bn" ? week.day_names_bn : week.day_names_en;
  const n = local.names;
  // RT-4: `?section=&lab=` shows another section without changing one's own.
  const sectionParam = params.get("section");
  const labParam = params.get("lab");
  const own = useMemo(
    () =>
      sectionParam
        ? {
            batchId: n.batchOfSection(sectionParam),
            sectionId: sectionParam,
            labGroupId: labParam || null,
            extra: local.own?.sectionId === sectionParam ? local.own.extra : [],
          }
        : local.viewer,
    [sectionParam, labParam, n, local.own, local.viewer],
  );
  const dates = weekDates(date, week.start_day);
  const days = useMemo(
    () => (local.data && own ? dates.map((d) => routineFor(local.data!, own, d)) : []),
    // `dates` follows `date` and the start day.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [local.data, own, date, week.start_day],
  );
  const day = days.find((d) => d.date === date);
  const colorMap = useMemo(
    () =>
      local.data ? sectionColorMap(local.data.slots, own, n.courseCode) : new Map<string, number>(),
    [local.data, own, n],
  );

  const badgeDays = setting("changed_badge_days");
  const changed = useMemo(
    () =>
      local.data ? changedSlotIds(local.data, today, Date.now(), badgeDays) : new Set<string>(),
    [local.data, today, badgeDays],
  );
  const live = useMemo(
    () => (day && date === today ? liveStates(day.entries, localTime(now)) : new Map()),
    [day, date, today, now],
  );

  const scheduled = local.data
    ? local.versions
        .filter(
          (v) =>
            v.semester_id === local.data!.semesterId &&
            v.status === "published" &&
            (v.effective_from ?? "") > today,
        )
        .sort((a, b) => (a.effective_from ?? "").localeCompare(b.effective_from ?? ""))[0]
    : undefined;
  const teaching = own?.teacher ?? null;
  const showing = teaching
    ? `${tr("home.teaching")} · ${n.teacherInitial(teaching.facultyId)}`
    : own
      ? [
          n.section(own.sectionId),
          own.labGroupId ? fill(tr("onb.labShort"), { g: n.labGroup(own.labGroupId) }) : null,
        ]
          .filter(Boolean)
          .join(" · ")
      : "";

  const body = () => {
    if (!local.loaded) return null;
    if (!local.data) {
      return (
        <Card>
          <p className="font-body text-body text-text-muted">{tr("rt.noSemester")}</p>
        </Card>
      );
    }
    if (!own) {
      return (
        <Card>
          <div className="flex flex-col gap-3">
            <p className="font-body text-body text-text-muted">{tr("rt.pickSection")}</p>
            <Link
              href="/choose-class?view=1"
              className="inline-flex h-14 w-full items-center justify-center rounded-button bg-accent px-5 font-body text-body font-semibold text-on-accent hover:opacity-90"
            >
              {tr("rt.pickSectionButton")}
            </Link>
          </div>
        </Card>
      );
    }
    if (!days.some((d) => d.versionId || d.off)) {
      return (
        <Card>
          <p className="font-body text-body text-text-muted">{tr("rt.noVersion")}</p>
        </Card>
      );
    }
    if (mode === "weekly") {
      return days.some((d) => d.entries.length) ? (
        <WeekGrid
          days={days}
          timeSlots={[...local.data.timeSlots]}
          workingDays={local.data.workingDays ?? week.working_days}
          today={today}
          names={n}
          locale={locale}
          tr={tr}
          colorMap={colorMap}
          onOpen={(entry, d) => setOpen({ entry, date: d })}
        />
      ) : (
        <Card>
          <p className="font-body text-body text-text-muted">{tr("rt.weekEmpty")}</p>
        </Card>
      );
    }
    return day ? (
      <div
        className="touch-pan-y select-none"
        onPointerDown={(e) => {
          if (e.pointerType === "mouse" && e.button !== 0) return;
          swipe.current = { x: e.clientX, y: e.clientY };
          dragged.current = false;
        }}
        onPointerUp={(e) => {
          const start = swipe.current;
          swipe.current = null;
          if (!start) return;
          const dx = e.clientX - start.x;
          if (Math.abs(dx) < 60 || Math.abs(dx) < Math.abs(e.clientY - start.y)) return;
          dragged.current = true;
          setDate(addDays(date, dx < 0 ? 1 : -1));
        }}
        onPointerCancel={() => {
          swipe.current = null;
        }}
        onClickCapture={(e) => {
          if (!dragged.current) return;
          dragged.current = false;
          e.preventDefault();
          e.stopPropagation();
        }}
      >
        <DayView
          day={day}
          names={n}
          locale={locale}
          tr={tr}
          changed={changed}
          live={live}
          isToday={date === today}
          colorMap={colorMap}
          sectionId={own.sectionId}
          courseOfSlot={(id) => local.data?.slots.find((s) => s.id === id)?.course_id ?? null}
          onOpen={(entry) => setOpen({ entry, date })}
          onTeacher={(id) => router.push(`/teacher/${id}`)}
          onRoom={(id) => router.push(`/room/${id}?date=${date}`)}
        />
      </div>
    ) : null;
  };

  return (
    <>
      <div className="flex items-start gap-2">
        <div className="min-w-0 flex-1">
          <h1
            className="bg-clip-text font-display text-display font-bold text-transparent"
            style={{ backgroundImage: TEXT_GRADIENT }}
          >
            {tr("rt.title")}
          </h1>
          {local.semester ? (
            <p className="font-body text-small font-semibold text-text">
              {str(local.semester.name)}
            </p>
          ) : null}
          <p className="font-body text-small text-text-muted">{deptName}</p>
          <FreshnessLabel />
        </div>
        <IconButton icon="search" label={tr("rt.search")} onClick={() => router.push("/search")} />
        <IconButton
          icon="refresh"
          label={tr("rt.sync")}
          onClick={() => void refresh()}
          className={syncing ? "animate-spin" : undefined}
        />
      </div>

      {scheduled?.effective_from ? (
        <p className="-mt-2 font-body text-small text-warning">
          {fill(tr("rt.scheduled"), {
            v: localDigits(scheduled.label, locale),
            date: shortDate(scheduled.effective_from, locale),
          })}
        </p>
      ) : null}

      <SegmentedControl<Mode>
        options={[
          { value: "daily", label: tr("rt.daily") },
          { value: "weekly", label: tr("rt.weekly") },
        ]}
        value={mode}
        onChange={setMode}
      />

      {/* Same as the phone: the week's days only; swipe the day to move on. */}
      <DateStrip
        days={dates.map((d) => ({
          key: d,
          day: localDigits(Number(d.slice(8)), locale),
          weekday: tr(`dayShort.${dayIndexOfDate(d)}` as MessageKey).toUpperCase(),
          label: dateLine(d, locale, dayNames),
        }))}
        selected={date}
        onSelect={setDate}
      />

      {showing ? (
        <div className="flex flex-col gap-1">
          <p className="flex min-w-0 items-center gap-2 font-body text-small text-text-muted">
            {tr("rt.showing")}
            <span
              className="truncate rounded-full px-2.5 py-0.5 font-semibold text-white"
              style={{ background: gradientBg("ocean") }}
            >
              {showing}
            </span>
          </p>
          {local.own && sectionParam ? (
            <Link href="/routine" className="font-body text-small font-semibold text-accent">
              {tr("rt.myRoutine")}
            </Link>
          ) : null}
        </div>
      ) : null}

      {body()}

      <ClassSheet
        entry={open?.entry ?? null}
        date={open?.date ?? date}
        local={local}
        onClose={() => setOpen(null)}
      />
    </>
  );
}
