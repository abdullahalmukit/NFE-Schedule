"use client";
/**
 * Screen 6 Empty rooms (RM-1): search, day chips (the next date of each
 * working day), slot dropdown, "N of M rooms", room cards with a Lab badge,
 * and a table view. Works from the local data (offline). Room → N-9.
 */
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import {
  addDays,
  dayIndexOfDate,
  defaultSlotId,
  fill,
  formatTime,
  freeRoomIds,
  localDigits,
  localIsoDate,
  localTime,
  roomMatches,
  roomUsesOn,
  toMinutes,
  versionInEffectFor,
  type MessageKey,
  type RoomInfo,
  type RoomUse,
} from "@nfe/core";
import { Card, ChoiceChip, IconButton, Pill, RoomCard, SelectButton, TextField } from "@nfe/ui/web";
import { useStudent } from "@/lib/offline/student-context";
import { useRoutineData, useSettings } from "@/lib/offline/use-local";
import { useNow } from "@/lib/offline/use-now";
import { Sheet } from "../_components/sheet";

type ViewMode = "list" | "table";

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

  // Each working day, in week order, on its next date from today.
  const days = useMemo(() => {
    const order = [0, 1, 2, 3, 4, 5, 6].map((i) => (week.start_day + i) % 7);
    return order
      .filter((d) => week.working_days.includes(d))
      .map((d) => ({ day: d, date: addDays(today, (d - dayIndexOfDate(today) + 7) % 7) }));
  }, [week.start_day, week.working_days, today]);

  const [date, setDate] = useState<string | null>(null);
  const [slotId, setSlotId] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [view, setView] = useState<ViewMode>("list");
  const [picking, setPicking] = useState(false);

  const chosen =
    date && days.some((d) => d.date === date)
      ? date
      : ([...days].sort((a, b) => a.date.localeCompare(b.date))[0]?.date ?? today);
  const timeSlots = useMemo(
    () =>
      [...(local.data?.timeSlots ?? [])]
        .sort((a, b) => a.position - b.position)
        .map((s) => ({ id: s.id, start: s.start_time.slice(0, 5), end: s.end_time.slice(0, 5) })),
    [local.data],
  );
  const autoSlot = local.data
    ? defaultSlotId(local.data.timeSlots, chosen === today ? nowTime : null)
    : null;
  const slot = timeSlots.find((s) => s.id === slotId) ?? timeSlots.find((s) => s.id === autoSlot);

  const uses = useMemo(
    () =>
      local.data
        ? roomUsesOn(local.data, chosen, (id) => local.names.batchOfSection(id))
        : new Map<string, RoomUse[]>(),
    [local.data, local.names, chosen],
  );
  const matching = useMemo(
    () => (query.trim() ? local.rooms.filter((r) => roomMatches(r.label, query)) : local.rooms),
    [local.rooms, query],
  );
  const free = useMemo(() => {
    if (!slot) return [] as RoomInfo[];
    const ids = new Set(
      freeRoomIds(
        uses,
        matching.map((r) => r.id),
        slot.start,
        slot.end,
      ),
    );
    return matching.filter((r) => ids.has(r.id));
  }, [uses, matching, slot]);

  const isNow =
    Boolean(slot) &&
    chosen === today &&
    toMinutes(nowTime) >= toMinutes(slot!.start) &&
    toMinutes(nowTime) < toMinutes(slot!.end);
  const hasVersion = local.data
    ? Boolean(versionInEffectFor(local.versions, local.data.semesterId, chosen))
    : false;
  const blocked = stage === "guest" && !guestRooms;
  const rangeText = (s: { start: string; end: string }) =>
    `${formatTime(s.start, "file", locale)} – ${formatTime(s.end, "file", locale)}`;
  const openRoom = (id: string) => router.push(`/room/${id}?date=${chosen}`);
  const userOf = (roomId: string, s: { start: string; end: string }) =>
    (uses.get(roomId) ?? []).find(
      (u) => toMinutes(u.start) < toMinutes(s.end) && toMinutes(s.start) < toMinutes(u.end),
    ) ?? null;

  const body = () => {
    if (!local.loaded) return null;
    if (blocked) {
      return (
        <Card>
          <p className="font-body text-body text-text-muted">{tr("rm.guestOff")}</p>
        </Card>
      );
    }
    if (!local.data || !hasVersion || !slot) {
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
        <div className="overflow-x-auto">
          <table className="border-separate border-spacing-1">
            <thead>
              <tr>
                <th />
                {timeSlots.map((s) => (
                  <th
                    key={s.id}
                    className={`px-1 font-body text-small font-semibold ${s.id === slot.id ? "text-accent" : "text-text-muted"}`}
                  >
                    {formatTime(s.start, "file", locale)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {matching.map((r) => (
                <tr
                  key={r.id}
                  className="cursor-pointer hover:opacity-80"
                  onClick={() => openRoom(r.id)}
                >
                  <th className="pr-3 text-left">
                    <span className="block font-body text-caption text-text-muted">
                      {r.building}
                    </span>
                    <span className="font-body text-body font-semibold">{r.number}</span>
                  </th>
                  {timeSlots.map((s) => {
                    const use = userOf(r.id, s);
                    return (
                      <td
                        key={s.id}
                        className={`h-10 w-[72px] rounded-lg text-center font-body text-small font-semibold ${use ? "bg-surface text-text-muted" : "bg-accent-soft text-accent"} ${s.id === slot.id ? "outline-2 outline-accent" : ""}`}
                      >
                        {use
                          ? local.names.slotGroup({
                              section_id: use.sectionId,
                              lab_group_id: use.labGroupId,
                            })
                          : tr("rm.free")}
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
    if (!free.length) {
      return (
        <Card>
          <p className="font-body text-body text-text-muted">
            {tr(query.trim() ? "rm.noMatch" : "rm.none")}
          </p>
        </Card>
      );
    }
    return (
      <div className="grid grid-cols-2 gap-3">
        {free.map((r) => (
          <RoomCard
            key={r.id}
            building={r.building}
            number={r.number}
            badge={r.type === "lab" ? tr("rm.lab") : undefined}
            onClick={() => openRoom(r.id)}
          />
        ))}
      </div>
    );
  };

  return (
    <>
      <div className="flex items-center gap-3">
        <div className="min-w-0 flex-1">
          <h1 className="font-display text-display font-bold">{tr("rm.title")}</h1>
          <p className="font-body text-body text-text-muted">{fill(tr("rm.subtitle"), { dept })}</p>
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
        {days.map((d) => (
          <ChoiceChip
            key={d.day}
            shape="pill"
            label={tr(`dayShort.${d.day}` as MessageKey)}
            selected={d.date === chosen}
            onClick={() => setDate(d.date)}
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

      {slot && hasVersion && !blocked ? (
        <div className="flex items-center justify-between">
          <h2 className="font-body text-heading font-semibold">
            {tr(isNow ? "rm.availableNow" : "rm.available")}
          </h2>
          <Pill
            tone="accent"
            label={fill(tr("rm.count"), {
              n: localDigits(free.length, locale),
              total: localDigits(matching.length, locale),
            })}
          />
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
