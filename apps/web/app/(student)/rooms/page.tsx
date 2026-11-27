"use client";
/**
 * Screen 6 Empty rooms (RM-1): every working day on one page — each on its
 * next date from today — with the rooms free in one time slot. Search, slot
 * dropdown, room cards with a Lab badge, and a table view (rooms × days).
 * Works from the local data (offline). Room → N-9.
 */
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import {
  defaultSlotId,
  fill,
  formatTime,
  localDigits,
  localIsoDate,
  localTime,
  roomMatches,
  shortDate,
  toMinutes,
  upcomingWorkingDays,
  weekRoomAvailability,
  type MessageKey,
  type RoomUse,
} from "@nfe/core";
import {
  Card,
  ChoiceChip,
  cx,
  gradientBg,
  TEXT_GRADIENT,
  IconButton,
  SelectButton,
  TextField,
} from "@nfe/ui/web";
import { useStudent } from "@/lib/offline/student-context";
import { useRoutineData, useSettings } from "@/lib/offline/use-local";
import { useNow } from "@/lib/offline/use-now";
import { Sheet } from "../_components/sheet";

type ViewMode = "list" | "table";
const DAY_GRADIENTS = ["forest", "ocean", "berry", "sunset", "amber", "hero"] as const;

export default function RoomsPage() {
  const { tr, locale, stage } = useStudent();
  const router = useRouter();
  const setting = useSettings();
  const local = useRoutineData();
  const now = useNow();
  const week = setting("week");
  const dept = setting("department").code;
  const guestRooms = setting("guest.access").rooms;
  const today = localIsoDate(now);
  const nowTime = localTime(now);
  const dayNames = locale === "bn" ? week.day_names_bn : week.day_names_en;

  const days = useMemo(
    () => upcomingWorkingDays(today, week.start_day, week.working_days),
    [today, week.start_day, week.working_days],
  );

  const [slotId, setSlotId] = useState<string | null>(null);
  const [dayFilter, setDayFilter] = useState<number | null>(null);
  const [query, setQuery] = useState("");
  const [view, setView] = useState<ViewMode>("list");
  const [picking, setPicking] = useState(false);

  const timeSlots = useMemo(
    () =>
      [...(local.data?.timeSlots ?? [])]
        .sort((a, b) => a.position - b.position)
        .map((s) => ({ id: s.id, start: s.start_time.slice(0, 5), end: s.end_time.slice(0, 5) })),
    [local.data],
  );
  const todayWorks = days.some((d) => d.date === today);
  const autoSlot = local.data
    ? defaultSlotId(local.data.timeSlots, todayWorks ? nowTime : null)
    : null;
  const slot = timeSlots.find((s) => s.id === slotId) ?? timeSlots.find((s) => s.id === autoSlot);

  const matching = useMemo(
    () => (query.trim() ? local.rooms.filter((r) => roomMatches(r.label, query)) : local.rooms),
    [local.rooms, query],
  );
  const allWeekRooms = useMemo(
    () =>
      local.data && slot
        ? weekRoomAvailability(
            local.data,
            days,
            matching.map((r) => r.id),
            slot,
            (id) => local.names.batchOfSection(id),
          )
        : [],
    [local.data, local.names, days, matching, slot],
  );
  const roomById = useMemo(() => new Map(local.rooms.map((r) => [r.id, r])), [local.rooms]);

  const isNowSlot =
    Boolean(slot) &&
    toMinutes(nowTime) >= toMinutes(slot!.start) &&
    toMinutes(nowTime) < toMinutes(slot!.end);
  const blocked = stage === "guest" && !guestRooms;
  const anyVersion = allWeekRooms.some((d) => d.hasVersion);
  // Day chips: all days (default) or one day.
  const weekRooms =
    dayFilter === null ? allWeekRooms : allWeekRooms.filter((d) => d.day === dayFilter);
  const rangeText = (s: { start: string; end: string }) =>
    `${formatTime(s.start, "file", locale)} – ${formatTime(s.end, "file", locale)}`;
  const openRoom = (id: string, date: string) => router.push(`/room/${id}?date=${date}`);
  const userOf = (uses: Map<string, RoomUse[]>, roomId: string) =>
    slot
      ? ((uses.get(roomId) ?? []).find(
          (u) =>
            toMinutes(u.start) < toMinutes(slot.end) && toMinutes(slot.start) < toMinutes(u.end),
        ) ?? null)
      : null;
  const dayTitle = (d: { day: number; date: string }) =>
    `${dayNames[d.day] ?? tr(`dayShort.${d.day}` as MessageKey)}`;

  const body = () => {
    if (!local.loaded) return null;
    if (blocked) {
      return (
        <Card>
          <p className="font-body text-body text-text-muted">{tr("rm.guestOff")}</p>
        </Card>
      );
    }
    if (!local.data || !slot || !anyVersion) {
      return (
        <Card>
          <p className="font-body text-body text-text-muted">
            {tr(local.data ? "rt.noVersion" : "rt.noSemester")}
          </p>
        </Card>
      );
    }
    if (view === "table") {
      return (
        <div className="overflow-x-auto rounded-card bg-surface p-2 shadow-card">
          <table className="border-separate border-spacing-1">
            <thead>
              <tr>
                <th />
                {weekRooms.map((d) => (
                  <th
                    key={d.date}
                    className={cx(
                      "px-1 font-body text-small font-semibold",
                      d.date === today ? "text-accent" : "text-text-muted",
                    )}
                  >
                    {tr(`dayShort.${d.day}` as MessageKey)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {matching.map((r) => (
                <tr key={r.id}>
                  <th className="pr-2 text-left">
                    <span className="block font-body text-caption text-text-muted">
                      {r.building}
                    </span>
                    <span className="font-body text-small font-semibold">{r.number}</span>
                  </th>
                  {weekRooms.map((d) => {
                    const use = d.hasVersion ? userOf(d.uses, r.id) : null;
                    return (
                      <td key={d.date} className="p-0">
                        <button
                          type="button"
                          onClick={() => openRoom(r.id, d.date)}
                          className={cx(
                            "h-9 w-16 rounded-lg font-body text-[12px] font-semibold hover:opacity-80",
                            !d.hasVersion
                              ? "bg-surface-raised text-text-faint"
                              : use
                                ? "bg-surface-raised text-text-muted"
                                : "bg-accent-soft text-accent",
                          )}
                        >
                          {!d.hasVersion
                            ? "—"
                            : use
                              ? local.names.slotGroup({
                                  section_id: use.sectionId,
                                  lab_group_id: use.labGroupId,
                                })
                              : tr("rm.free")}
                        </button>
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      );
    }
    return (
      <div className="flex flex-col gap-4">
        {weekRooms.map((d) => {
          const i = days.findIndex((x) => x.day === d.day);
          const isToday = d.date === today;
          return (
            <section
              key={d.date}
              className={cx(
                "overflow-hidden rounded-card bg-surface shadow-card",
                isToday && "ring-2 ring-accent",
              )}
            >
              <div
                className="flex items-center gap-2 px-3.5 py-2.5 text-white"
                style={{ background: gradientBg(DAY_GRADIENTS[i % DAY_GRADIENTS.length]!) }}
              >
                <div className="min-w-0 flex-1">
                  <h2 className="font-body text-body font-bold">
                    {dayTitle(d)}
                    {isToday ? ` · ${tr("home.when.today")}` : ""}
                  </h2>
                  <p className="font-body text-caption opacity-90">{shortDate(d.date, locale)}</p>
                </div>
                <span className="rounded-full bg-white/22 px-2.5 py-0.5 font-body text-small font-semibold">
                  {!d.hasVersion
                    ? tr("rm.dayOff")
                    : d.free.length
                      ? fill(tr("rm.dayCount"), { n: localDigits(d.free.length, locale) })
                      : tr("rm.dayNone")}
                </span>
              </div>
              {d.hasVersion && d.free.length ? (
                <div className="grid grid-cols-4 gap-1.5 p-2.5">
                  {d.free.map((id) => {
                    const r = roomById.get(id);
                    if (!r) return null;
                    return (
                      <button
                        key={id}
                        type="button"
                        onClick={() => openRoom(id, d.date)}
                        className="flex min-w-0 flex-col rounded-xl bg-surface-raised px-2 py-1.5 text-left transition-transform hover:-translate-y-0.5 hover:bg-accent-soft"
                      >
                        <span className="flex items-center gap-1 font-body text-[11px] text-text-muted">
                          <span className="truncate">{r.building}</span>
                          {r.type === "lab" ? (
                            <span className="rounded bg-info-soft px-1 font-semibold text-info">
                              {tr("rm.lab")}
                            </span>
                          ) : null}
                        </span>
                        <span className="truncate font-display text-body font-bold">
                          {r.number}
                        </span>
                      </button>
                    );
                  })}
                </div>
              ) : d.hasVersion && query.trim() ? (
                <p className="px-3.5 py-3 font-body text-small text-text-muted">
                  {tr("rm.noMatch")}
                </p>
              ) : null}
            </section>
          );
        })}
      </div>
    );
  };

  return (
    <>
      <div className="flex items-start gap-3">
        <div className="min-w-0 flex-1">
          <h1
            className="bg-clip-text font-display text-display font-bold text-transparent"
            style={{ backgroundImage: TEXT_GRADIENT }}
          >
            {tr("rm.title")}
          </h1>
          <p className="font-body text-small text-text-muted">
            {fill(tr("rm.subtitle"), { dept })} · {tr("rm.allDays")}
          </p>
        </div>
        <IconButton
          icon={view === "list" ? "table" : "grid"}
          label={tr(view === "list" ? "rm.tableView" : "rm.listView")}
          onClick={() => setView(view === "list" ? "table" : "list")}
        />
      </div>

      <TextField
        value={query}
        onChange={setQuery}
        label={tr("rm.search")}
        placeholder={tr("rm.search")}
        icon="search"
        shape="pill"
        type="search"
      />

      <div className="flex gap-2 overflow-x-auto">
        <ChoiceChip
          shape="pill"
          label={tr("rm.dayAll")}
          selected={dayFilter === null}
          onClick={() => setDayFilter(null)}
        />
        {days.map((d) => (
          <ChoiceChip
            key={d.day}
            shape="pill"
            label={tr(`dayShort.${d.day}` as MessageKey)}
            selected={dayFilter === d.day}
            onClick={() => setDayFilter(d.day)}
          />
        ))}
      </div>

      {slot ? (
        <SelectButton
          label={tr("rm.slot")}
          value={rangeText(slot)}
          onClick={() => setPicking(true)}
        />
      ) : null}

      {slot && anyVersion && !blocked ? (
        <div className="flex items-center justify-between">
          <h2 className="font-body text-heading font-semibold">
            {tr(isNowSlot && todayWorks ? "rm.availableNow" : "rm.available")}
          </h2>
        </div>
      ) : null}

      {body()}

      <Sheet open={picking} label={tr("cs.close")} onClose={() => setPicking(false)}>
        <h2 className="font-body text-heading font-semibold">{tr("rm.pickSlot")}</h2>
        <div className="flex flex-col gap-1">
          {timeSlots.map((s) => {
            const active = s.id === slot?.id;
            return (
              <button
                key={s.id}
                type="button"
                role="radio"
                aria-checked={active}
                onClick={() => {
                  setSlotId(s.id);
                  setPicking(false);
                }}
                className={`flex h-14 items-center justify-between rounded-2xl px-4 font-body text-body font-semibold ${active ? "bg-accent-soft text-accent" : "bg-surface hover:bg-surface-raised"}`}
              >
                {rangeText(s)}
              </button>
            );
          })}
        </div>
      </Sheet>
    </>
  );
}
