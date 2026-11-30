import { describe, expect, it } from "vitest";
import { buildRoutineLocal, ROUTINE_TABLES, type RoutineTable } from "../src/routine/local";
import type { Row } from "../src/sync/engine";

const empty = () =>
  Object.fromEntries(ROUTINE_TABLES.map((t) => [t, [] as Row[]])) as Record<RoutineTable, Row[]>;

const ctx = {
  locale: "en" as const,
  workingDays: [0, 1, 2, 3, 4, 5],
  homeCode: "NFE",
  homeName: "Nutrition and Food Engineering",
  profile: { batch_id: "b", section_id: "s", lab_group_id: "g" },
};

describe("buildRoutineLocal", () => {
  it("is empty but usable before the tables load", () => {
    const local = buildRoutineLocal(null, ctx);
    expect(local.loaded).toBe(false);
    expect(local.data).toBeNull();
    expect(local.names.room("x")).toBe("");
  });

  it("names rooms, sections, lab groups and the active semester's data", () => {
    const t = empty();
    t.semesters = [{ id: "sem", name: "Fall 2026", is_active: true }];
    t.time_slots = [
      { id: "ts1", semester_id: "sem", position: 1, start_time: "08:20", end_time: "09:50" },
      { id: "old", semester_id: "other", position: 1, start_time: "08:00", end_time: "09:00" },
    ];
    t.buildings = [{ id: "bl", code: "AB-1", name: "Academic Building 1" }];
    t.rooms = [
      { id: "r2", building_id: "bl", number: "502", type: "lab", floor: 5 },
      { id: "r1", building_id: "bl", number: "304", type: "classroom" },
      { id: "gone", building_id: "bl", number: "999", deleted_at: "2026-01-01" },
    ];
    t.batches = [{ id: "b", code: "263" }];
    t.sections = [{ id: "s", batch_id: "b", name: "A" }];
    t.lab_groups = [{ id: "g", section_id: "s", name: "A1", status: "active" }];
    t.departments = [{ code: "CSE", name: "Computer Science" }];

    const local = buildRoutineLocal(t, ctx);
    expect(local.loaded).toBe(true);
    expect(local.data?.semesterId).toBe("sem");
    expect(local.data?.timeSlots.map((s) => s.id)).toEqual(["ts1"]);
    expect(local.names.room("r1")).toBe("AB-1: 304");
    expect(local.names.section("s")).toBe("263-A");
    expect(local.names.slotGroup({ section_id: "s", lab_group_id: "g" })).toBe("263-A1");
    expect(local.names.department("nfe")).toBe("Nutrition and Food Engineering");
    expect(local.names.department("CSE")).toBe("Computer Science");
    expect(local.rooms.map((r) => r.label)).toEqual(["AB-1: 304", "AB-1: 502"]);
    expect(local.rooms[1]).toMatchObject({ type: "lab", floor: 5 });
    expect(local.own).toMatchObject({ sectionId: "s", labGroupId: "g" });
    expect(local.labGroupsOf("s")).toEqual([{ id: "g", name: "A1" }]);
  });

  it("gives a faculty account its teaching view with its account id", () => {
    const t = empty();
    t.semesters = [{ id: "sem", name: "Fall 2026", is_active: true }];
    const local = buildRoutineLocal(t, {
      ...ctx,
      profile: {
        id: "u-teacher",
        batch_id: null,
        section_id: null,
        lab_group_id: null,
        account_type: "faculty",
        faculty_id: "f1",
      },
    });
    expect(local.own).toBeNull();
    expect(local.teaching?.teacher).toMatchObject({ facultyId: "f1", userId: "u-teacher" });
  });
});

describe("date lines", () => {
  it("uses the admin's day names and Bangla digits", async () => {
    const { dateLine, shortDate } = await import("../src/format/dates");
    const names = ["Saturday", "Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday"];
    expect(dateLine("2026-11-07", "en", names)).toBe("Saturday, 7 November");
    expect(shortDate("2026-11-29", "en")).toBe("Sun, 29 Nov");
    expect(shortDate("2026-11-29", "bn")).toContain("২৯");
  });
});
