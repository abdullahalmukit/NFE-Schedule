/** HOME-1 Home view and RT-8 version banner, on the Fall 2026 V5 fixture (263-A Lab A1). */
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import {
  routineFor,
  type ClassSlotRow,
  type RoutineData,
  type Student,
} from "../src/routine/compute";
import {
  addDays,
  departmentToday,
  homeView,
  localIsoDate,
  localTime,
  versionBanner,
  type AcademicEventRow,
} from "../src/routine/home";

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
const FRI = "2026-11-27";

describe("home view (HOME-1)", () => {
  it("shows the first class of the day as next before it starts", () => {
    const h = homeView(data, a1, [], WED, "07:00");
    expect(h.hasClassesToday).toBe(true);
    expect(h.next).toMatchObject({ date: WED, when: "today", entry: { start: "08:20" } });
    expect(h.list).toMatchObject({ date: WED, isToday: true });
    expect(h.list!.entries.map((e) => e.start)).toEqual(["08:20", "14:40"]);
  });

  it("marks a running class as now and drops finished ones from the list", () => {
    expect(homeView(data, a1, [], WED, "09:00").next?.when).toBe("now");
    const later = homeView(data, a1, [], WED, "10:00");
    expect(later.next).toMatchObject({ when: "today", entry: { start: "14:40" } });
    expect(later.list!.entries.map((e) => e.start)).toEqual(["14:40"]);
  });

  it("moves to the next day with classes when today is over", () => {
    const h = homeView(data, a1, [], WED, "23:00");
    expect(h.hasClassesToday).toBe(true);
    let date = addDays(WED, 1);
    while (routineFor(data, a1, date).entries.length === 0) date = addDays(date, 1);
    expect(h.next?.date).toBe(date);
    expect(h.next?.when).toBe(date === addDays(WED, 1) ? "tomorrow" : "later");
    expect(h.list).toMatchObject({ date, isToday: false });
    expect(h.list!.entries).toEqual(routineFor(data, a1, date).entries);
  });

  it("says no classes on Friday and points to Saturday", () => {
    const h = homeView(data, a1, [], FRI, "08:00");
    expect(h.hasClassesToday).toBe(false);
    expect(h.today.entries).toEqual([]);
    const sat = addDays(FRI, 1);
    if (routineFor(data, a1, sat).entries.length) expect(h.next?.when).toBe("tomorrow");
  });

  it("skips a cancelled class as next but keeps it in the list", () => {
    const lab = slots.find(
      (s) => s.section_id === "263-A" && s.day === 4 && s.lab_group_id === "263-A/A1",
    )!;
    const h = homeView(
      {
        ...data,
        exceptions: [
          {
            id: "x1",
            class_slot_id: lab.id,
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
          },
        ],
      },
      a1,
      [],
      WED,
      "07:00",
    );
    expect(h.next?.entry.start).toBe("14:40");
    expect(h.list!.entries.map((e) => [e.start, e.status])).toEqual([
      ["08:20", "cancelled"],
      ["14:40", "normal"],
    ]);
  });

  it("returns nothing ahead when no version is published", () => {
    const h = homeView({ ...data, versions: [] }, a1, [], WED, "07:00");
    expect(h).toMatchObject({ hasClassesToday: false, next: null, list: null });
  });

  it("lists the student's upcoming exams and deadlines in date order", () => {
    const ev = (over: Partial<AcademicEventRow>): AcademicEventRow => ({
      id: Math.random().toString(36),
      section_id: "263-A",
      lab_group_id: null,
      course_id: "0531-1103",
      kind: "quiz",
      title: "Quiz",
      date: "2026-11-28",
      start_time: null,
      end_time: null,
      in_class_time: true,
      room_id: null,
      ...over,
    });
    const events = [
      ev({ id: "late", date: "2026-12-01" }),
      ev({ id: "early", date: "2026-11-26", kind: "lab_exam", lab_group_id: "263-A/A1" }),
      ev({ id: "otherLab", lab_group_id: "263-A/A2" }),
      ev({ id: "otherSection", section_id: "263-B" }),
      ev({ id: "past", date: "2026-11-20" }),
      ev({ id: "far", date: "2027-01-20" }),
      ev({ id: "gone", deleted_at: "2026-11-21T00:00:00Z" }),
      ev({ id: "hw", kind: "assignment", date: "2026-11-30" }),
      ev({ id: "retake", section_id: "262-A", course_id: "X", kind: "mid" }),
    ];
    const h = homeView(
      data,
      { ...a1, extra: [{ section_id: "262-A", course_id: "X", lab_group_id: null }] },
      events,
      WED,
      "07:00",
    );
    expect(h.exams.map((e) => e.id)).toEqual(["early", "retake", "late"]);
    expect(h.deadlines.map((e) => e.id)).toEqual(["hw"]);
  });
});

describe("version banner (RT-8)", () => {
  const now = Date.parse("2026-11-02T12:00:00Z");
  it("shows the version in effect for the badge days until closed", () => {
    expect(versionBanner(data.versions, "fall26", "2026-11-02", now, 7, null)?.id).toBe("v5");
    expect(versionBanner(data.versions, "fall26", "2026-11-02", now, 7, "v5")).toBeNull();
    expect(versionBanner(data.versions, "fall26", "2026-11-02", now, 2, null)).toBeNull();
    expect(versionBanner(data.versions, "fall26", "2026-10-31", now, 7, null)).toBeNull();
  });
});

describe("local dates", () => {
  it("uses the device calendar, not UTC", () => {
    const d = new Date(2026, 10, 21, 0, 30);
    expect(localIsoDate(d)).toBe("2026-11-21");
    expect(localTime(d)).toBe("00:30");
    expect(addDays("2026-11-30", 2)).toBe("2026-12-02");
  });

  it("gives the Dhaka date on a UTC server", () => {
    // 00:30 in Dhaka on 1 Dec is 18:30 UTC on 30 Nov.
    expect(departmentToday(new Date("2026-11-30T18:30:00Z"))).toBe("2026-12-01");
    expect(departmentToday(new Date("2026-11-30T17:59:00Z"))).toBe("2026-11-30");
    expect(departmentToday(new Date("2026-12-31T18:00:00Z"))).toBe("2027-01-01");
  });
});
