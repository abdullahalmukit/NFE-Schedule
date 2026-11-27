import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import type { ClassSlotRow, ExceptionRow, RoutineData } from "../src/routine/compute";
import {
  defaultSlotId,
  freeRoomIds,
  roomMatches,
  roomTimeline,
  roomUsesOn,
} from "../src/routine/rooms";
import { upcomingWorkingDays, weekRoomAvailability } from "../src/routine/rooms-week";

interface FixtureClass {
  day: number;
  slot: number;
  span: number;
  batch: string;
  section: string;
  sectionLabel: string;
  courseCode: string;
  labGroup: string | null;
  facultyInitial: string;
  building: string;
  room: string;
}
const fixture = JSON.parse(
  readFileSync(
    fileURLToPath(new URL("../../../fixtures/routine-fall-2026-v5.expected.json", import.meta.url)),
    "utf8",
  ),
) as { classes: FixtureClass[]; timeSlots: { position: number; start: string; end: string }[] };

const roomOf = (c: FixtureClass) => `${c.building}:${c.room}`;
const slots: ClassSlotRow[] = fixture.classes.map((c, i) => ({
  id: `c${i}`,
  version_id: "v5",
  section_id: `${c.batch}-${c.section}`,
  lab_group_id: c.labGroup ? `${c.batch}-${c.section}/${c.labGroup}` : null,
  course_id: c.courseCode,
  section_label: c.sectionLabel,
  faculty_id: c.facultyInitial,
  room_id: roomOf(c),
  day: c.day,
  time_slot_id: `ts${c.slot}`,
  span: c.span,
  note: null,
}));
const data: RoutineData = {
  semesterId: "fall26",
  versions: [
    {
      id: "v5",
      semester_id: "fall26",
      status: "published",
      effective_from: "2026-11-01",
      published_at: "2026-10-30T10:00:00Z",
    },
  ],
  slots,
  timeSlots: fixture.timeSlots.map((s) => ({
    id: `ts${s.position}`,
    position: s.position,
    start_time: `${s.start}:00`,
    end_time: `${s.end}:00`,
  })),
  workingDays: [0, 1, 2, 3, 4, 5],
};
const WED = "2026-11-25"; // day 4
const FRI = "2026-11-27";
const ts = (p: number) => fixture.timeSlots.find((s) => s.position === p)!;
const allRooms = [...new Set(fixture.classes.map(roomOf))].sort();

/** Rooms busy in a slot position on a day, counting merged cells. */
const busyAt = (day: number, pos: number) =>
  new Set(
    fixture.classes
      .filter((c) => c.day === day && pos >= c.slot && pos < c.slot + Math.max(1, c.span))
      .map(roomOf),
  );

const ex = (over: Partial<ExceptionRow>): ExceptionRow => ({
  id: "x",
  class_slot_id: null,
  section_id: "263-A",
  lab_group_id: null,
  date: WED,
  type: "cancelled",
  course_id: null,
  faculty_id: null,
  new_date: null,
  new_time_slot_id: null,
  new_start: null,
  new_end: null,
  new_room_id: null,
  note: null,
  ...over,
});

describe("empty rooms (RM-1)", () => {
  it("matches the Fall 2026 file in every slot of every day", () => {
    expect(allRooms).toHaveLength(26);
    for (const day of [0, 1, 2, 3, 4, 5]) {
      const date = `2026-11-${21 + day}`;
      const uses = roomUsesOn(data, date);
      for (const s of fixture.timeSlots) {
        const free = freeRoomIds(uses, allRooms, s.start, s.end);
        const busy = busyAt(day, s.position);
        expect(free.length).toBe(allRooms.length - busy.size);
        expect(free.some((r) => busy.has(r))).toBe(false);
      }
    }
  });

  it("frees every room on a day off", () => {
    expect(roomUsesOn(data, FRI).size).toBe(0);
    const holiday = roomUsesOn(
      {
        ...data,
        calendar: [{ date: WED, end_date: null, type: "holiday", title: null, applies_to: null }],
      },
      WED,
    );
    expect(holiday.size).toBe(0);
  });

  it("frees only the rooms of the batches a holiday applies to", () => {
    const uses = roomUsesOn(
      {
        ...data,
        calendar: [
          {
            date: WED,
            end_date: null,
            type: "no_class",
            title: null,
            applies_to: { batch_ids: ["263"] },
          },
        ],
      },
      WED,
      (sectionId) => sectionId.split("-")[0]!,
    );
    const all = [...uses.values()].flat();
    expect(all.length).toBeGreaterThan(0);
    expect(all.some((u) => u.sectionId.startsWith("263-"))).toBe(false);
  });

  it("follows cancellations, room changes, moves and makeup classes", () => {
    const first = slots.find((s) => s.day === 4 && s.time_slot_id === "ts1" && s.span === 1)!;
    const s1 = ts(1);
    // A room free in slots 1 and 2 on Wednesday.
    const spare = freeRoomIds(roomUsesOn(data, WED), allRooms, s1.start, ts(2).end)[0]!;

    const cancelled = roomUsesOn(
      { ...data, exceptions: [ex({ class_slot_id: first.id, type: "cancelled" })] },
      WED,
    );
    expect(freeRoomIds(cancelled, allRooms, s1.start, s1.end)).toContain(first.room_id);

    const changed = roomUsesOn(
      {
        ...data,
        exceptions: [ex({ class_slot_id: first.id, type: "room_change", new_room_id: spare })],
      },
      WED,
    );
    const changedFree = freeRoomIds(changed, allRooms, s1.start, s1.end);
    expect(changedFree).not.toContain(spare);
    expect(changed.get(spare)![0]!.status).toBe("room_changed");

    const movedAway = roomUsesOn(
      {
        ...data,
        exceptions: [ex({ class_slot_id: first.id, type: "rescheduled", new_date: FRI })],
      },
      WED,
    );
    expect(freeRoomIds(movedAway, allRooms, s1.start, s1.end)).toContain(first.room_id);

    const movedHere = roomUsesOn(
      {
        ...data,
        exceptions: [
          ex({
            class_slot_id: first.id,
            type: "rescheduled",
            date: "2026-11-18",
            new_date: WED,
            new_time_slot_id: "ts1",
            new_room_id: spare,
          }),
        ],
      },
      WED,
    );
    expect(movedHere.get(spare)!.map((u) => u.status)).toContain("moved_here");

    const makeup = roomUsesOn(
      {
        ...data,
        exceptions: [
          ex({
            id: "m",
            type: "makeup",
            course_id: "X",
            new_start: "08:30",
            new_end: "09:00",
            new_room_id: spare,
          }),
        ],
      },
      WED,
    );
    expect(freeRoomIds(makeup, allRooms, s1.start, s1.end)).not.toContain(spare);
    expect(freeRoomIds(makeup, allRooms, ts(2).start, ts(2).end)).toContain(spare);
  });
});

describe("room timeline (RM-2)", () => {
  it("lists classes and merges free slots in a row", () => {
    const room = allRooms[0]!;
    const uses = roomUsesOn(data, WED).get(room) ?? [];
    const items = roomTimeline(uses, data.timeSlots);
    expect(items.filter((i) => i.kind === "busy")).toHaveLength(uses.length);
    const starts = items.map((i) => (i.kind === "busy" ? i.use.start : i.start));
    expect([...starts].sort()).toEqual(starts);
    for (let i = 1; i < items.length; i++) {
      expect(items[i - 1]!.kind === "free" && items[i]!.kind === "free").toBe(false);
    }
  });

  it("is one free block for an unused room", () => {
    const items = roomTimeline([], data.timeSlots);
    const first = ts(1);
    const last = ts(Math.max(...fixture.timeSlots.map((s) => s.position)));
    expect(items).toHaveLength(1);
    expect(items[0]).toMatchObject({ kind: "free", start: first.start, end: last.end });
  });
});

describe("helpers", () => {
  it("matches rooms loosely", () => {
    expect(roomMatches("AB-1: 304", "ab1 304")).toBe(true);
    expect(roomMatches("AB-1: 304", "304")).toBe(true);
    expect(roomMatches("AB-1: 304", "305")).toBe(false);
  });

  it("picks the running or next slot", () => {
    expect(defaultSlotId(data.timeSlots, null)).toBe("ts1");
    expect(defaultSlotId(data.timeSlots, "06:00")).toBe("ts1");
    expect(defaultSlotId(data.timeSlots, ts(2).start)).toBe("ts2");
    expect(defaultSlotId(data.timeSlots, "23:59")).toBe("ts1");
  });
});

describe("empty rooms for the whole week (RM-1, one page)", () => {
  it("lists working days in week order from today on their next dates", () => {
    // Friday 2026-11-27 (day 6) is not a working day; Saturday starts the week.
    expect(upcomingWorkingDays(FRI, 0, [0, 1, 2, 3, 4, 5])).toEqual([
      { day: 0, date: "2026-11-28" },
      { day: 1, date: "2026-11-29" },
      { day: 2, date: "2026-11-30" },
      { day: 3, date: "2026-12-01" },
      { day: 4, date: "2026-12-02" },
      { day: 5, date: "2026-12-03" },
    ]);
    expect(upcomingWorkingDays(WED, 0, [0, 4])).toEqual([
      { day: 0, date: "2026-11-28" },
      { day: 4, date: WED },
    ]);
  });

  it("matches the file for every day in one slot", () => {
    const s = ts(1);
    const days = upcomingWorkingDays("2026-11-21", 0, [0, 1, 2, 3, 4, 5]);
    const week = weekRoomAvailability(data, days, allRooms, s);
    expect(week).toHaveLength(6);
    for (const d of week) {
      expect(d.hasVersion).toBe(true);
      expect(d.free.length).toBe(allRooms.length - busyAt(d.day, 1).size);
    }
    const before = weekRoomAvailability(data, [{ day: 0, date: "2026-10-24" }], allRooms, s);
    expect(before[0]).toMatchObject({ hasVersion: false, free: [] });
  });
});
