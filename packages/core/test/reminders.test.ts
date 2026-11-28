/** NT-4 class reminders and ME-4 calendar export, on the Fall 2026 V5 fixture (263-A Lab A1). */
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import {
  classAlerts,
  classInstant,
  classesBetween,
  daysBetween,
  exportUntil,
  reminderChoices,
  reminderMinutes,
  routineIcs,
  upcomingReminders,
} from "../src/personal/reminders";
import type { ClassSlotRow, ExceptionRow, RoutineData, Student } from "../src/routine/compute";
import type { Names } from "../src/routine/local";

interface FixtureClass {
  batch: string;
  section: string;
  day: number;
  slot: number;
  span: number;
  courseCode: string;
  sectionLabel: string;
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

const slots: ClassSlotRow[] = fixture.classes.map((c, i) => ({
  id: `c${i}`,
  version_id: "v5",
  section_id: `${c.batch}-${c.section}`,
  lab_group_id: c.labGroup ? `${c.batch}-${c.section}/${c.labGroup}` : null,
  course_id: c.courseCode,
  section_label: c.sectionLabel,
  faculty_id: c.facultyInitial,
  room_id: `${c.building}:${c.room}`,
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
};
const a1: Student = { batchId: "b263", sectionId: "263-A", labGroupId: "263-A/A1" };
const WED = "2026-11-25";

const names = {
  courseCode: (id) => id ?? "",
  courseTitle: (id) => (id === "0531-1104" ? "Food Chemistry, Lab" : (id ?? "")),
  course: () => undefined,
  teacherInitial: (id) => id ?? "",
  teacher: () => undefined,
  room: (id) => (id ? id.replace(":", ": ") : ""),
  section: (id) => id ?? "",
  labGroup: (id) => (id ? id.split("/")[1]! : ""),
  batchOfSection: () => null,
  batch: () => "",
  slotGroup: () => "",
  department: () => "",
} satisfies Names;

const setting = { options_minutes: [30, 10, 15], default_minutes: 15 };

describe("reminder choice", () => {
  it("offers Off and the admin's minutes in order", () => {
    expect(reminderChoices(setting)).toEqual([0, 10, 15, 30]);
  });
  it("keeps the user's choice while it is offered, else the default", () => {
    expect(reminderMinutes("off", setting)).toBe(0);
    expect(reminderMinutes("30", setting)).toBe(30);
    expect(reminderMinutes("45", setting)).toBe(15);
    expect(reminderMinutes(null, setting)).toBe(15);
    expect(reminderMinutes(null, { ...setting, default_minutes: 0 })).toBe(0);
  });
});

describe("classes and times", () => {
  it("lists Wednesday's two A1 classes", () => {
    const list = classesBetween(data, a1, WED, 1);
    expect(list.map((c) => c.entry.start)).toEqual(["08:20", "14:40"]);
    expect(list[0]!.id).toBe(`${list[0]!.entry.key}@${WED}`);
  });
  it("places a class in Dhaka time", () => {
    expect(classInstant(WED, "08:20", 360).toISOString()).toBe("2026-11-25T02:20:00.000Z");
  });
  it("counts export days", () => {
    expect(daysBetween("2026-11-25", "2026-11-25")).toBe(1);
    expect(daysBetween("2026-11-25", "2026-12-04")).toBe(10);
    expect(daysBetween("2026-11-25", "2026-11-20")).toBe(1);
    expect(exportUntil("2026-11-25", "2027-01-15")).toBe("2027-01-15");
    expect(exportUntil("2026-11-25", "2026-10-01")).toBe("2027-03-24");
    expect(exportUntil("2026-11-25", null, 10)).toBe("2026-12-04");
  });
});

describe("upcoming reminders (NT-4)", () => {
  const base = { data, student: a1, names, today: WED, locale: "en" as const, days: 1 };

  it("reminds before each class still ahead", () => {
    const r = upcomingReminders({ ...base, now: new Date("2026-11-25T00:00:00Z"), minutes: 15 });
    expect(r.map((x) => x.at.toISOString())).toEqual([
      "2026-11-25T02:05:00.000Z",
      "2026-11-25T08:25:00.000Z",
    ]);
    expect(r[0]).toMatchObject({
      title: "0531-1104 Food Chemistry, Lab in 15 min",
      date: WED,
    });
    expect(r[0]!.id.startsWith("reminder:")).toBe(true);
    expect(r[0]!.subtitle).toBe("08:20 – 09:50");
    const lines = r[0]!.body.split("\n");
    expect(lines[0]).toBe("🕒 08:20 – 09:50");
    expect(lines.some((l) => l.startsWith("📍 Room "))).toBe(true);
    expect(lines.some((l) => l.startsWith("📘 0531-1104"))).toBe(true);
  });
  it("skips reminders already past and does nothing when off", () => {
    const now = new Date("2026-11-25T03:00:00Z");
    expect(upcomingReminders({ ...base, now, minutes: 15 })).toHaveLength(1);
    expect(upcomingReminders({ ...base, now, minutes: 0 })).toEqual([]);
  });
  it("leaves out a cancelled class", () => {
    const first = classesBetween(data, a1, WED, 1)[0]!;
    const cancel: ExceptionRow = {
      id: "x1",
      class_slot_id: first.entry.classSlotId,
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
    };
    const r = upcomingReminders({
      ...base,
      data: { ...data, exceptions: [cancel] },
      now: new Date("2026-11-25T00:00:00Z"),
      minutes: 10,
    });
    expect(r.map((x) => x.subtitle.slice(0, 5))).toEqual(["02:40"]);
  });
  it("writes Bangla texts", () => {
    const r = upcomingReminders({
      ...base,
      locale: "bn",
      now: new Date("2026-11-25T00:00:00Z"),
      minutes: 15,
    });
    expect(r[0]!.title).toContain("১৫");
  });
});

describe("class notification (live progress)", () => {
  const base = { data, student: a1, names, today: WED, locale: "en" as const };
  it("lists classes not yet ended, with the upcoming time and one meta line", () => {
    // 08:40 Dhaka: the 08:20 lab is running, the later class is ahead.
    const now = new Date("2026-11-25T02:40:00Z");
    const r = classAlerts({ ...base, now, minutes: 30, days: 1 });
    expect(r).toHaveLength(2);
    expect(r[0]).toMatchObject({
      course: "0531-1104 Food Chemistry, Lab",
      startMs: Date.parse("2026-11-25T02:20:00Z"),
      endMs: Date.parse("2026-11-25T03:50:00Z"),
      remindMs: Date.parse("2026-11-25T01:50:00Z"),
      date: WED,
    });
    expect(r[0]!.meta.startsWith("08:20 – 09:50 · Room ")).toBe(true);
    expect(r[0]!.id).not.toContain("reminder:");
  });
  it("keeps the live card when the upcoming card is off", () => {
    const r = classAlerts({ ...base, now: new Date("2026-11-25T00:00:00Z"), minutes: 0, days: 1 });
    expect(r.length).toBeGreaterThan(0);
    expect(r.every((x) => x.remindMs === null)).toBe(true);
  });
});

describe("calendar export (ME-4)", () => {
  const { ics, count } = routineIcs({
    data,
    student: a1,
    names,
    fromDate: WED,
    untilDate: "2026-11-26",
    calendarName: "NFE Schedule · 263-A",
    locale: "en",
    now: new Date("2026-11-24T12:00:00Z"),
  });

  it("writes one event per class in UTC", () => {
    expect(count).toBe(classesBetween(data, a1, WED, 2).length);
    expect(ics.match(/BEGIN:VEVENT/g)).toHaveLength(count);
    expect(ics).toContain("DTSTART:20261125T022000Z");
    expect(ics.startsWith("BEGIN:VCALENDAR\r\n")).toBe(true);
    expect(ics.endsWith("END:VCALENDAR\r\n")).toBe(true);
  });
  it("escapes text and keeps lines short", () => {
    expect(ics).toContain("SUMMARY:0531-1104 Food Chemistry\\, Lab");
    expect(ics).toContain("X-WR-CALNAME:NFE Schedule · 263-A");
    for (const line of ics.split("\r\n")) {
      expect(new TextEncoder().encode(line).length).toBeLessThanOrEqual(75);
    }
  });
  it("names room, teacher and class", () => {
    expect(ics).toMatch(/LOCATION:\S+: \S+/);
    expect(ics).toContain("DESCRIPTION:Teacher: ");
  });
});
