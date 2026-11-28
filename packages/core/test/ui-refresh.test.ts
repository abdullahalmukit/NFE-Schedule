import { describe, expect, it } from "vitest";
import {
  afterCleared,
  classParts,
  crDirectory,
  crDirectoryByBatch,
  departmentNotices,
  DEVELOPER,
  filterCrDirectory,
  homeCardOrder,
  laterIso,
  noticeUnread,
  visibleNotices,
  type NoticeRow,
  type SectionCrRow,
} from "../src";

const notice = (over: Partial<NoticeRow>): NoticeRow =>
  ({
    id: "n",
    title: "t",
    body: "b",
    scope: "department",
    batch_id: null,
    section_id: null,
    lab_group_id: null,
    course_id: null,
    pinned: false,
    published_at: "2026-11-20T10:00:00Z",
    expires_at: null,
    deleted_at: null,
    ...over,
  }) as NoticeRow;

describe("notification inbox", () => {
  it("hides items up to the clear moment", () => {
    const items = [
      { id: "a", created_at: "2026-11-20T10:00:00Z" },
      { id: "b", created_at: "2026-11-21T10:00:00Z" },
    ];
    expect(afterCleared(items, null).map((i) => i.id)).toEqual(["a", "b"]);
    expect(afterCleared(items, "2026-11-20T10:00:00Z").map((i) => i.id)).toEqual(["b"]);
  });

  it("keeps department-wide notices only, pinned then newest", () => {
    const list = departmentNotices(
      [
        notice({ id: "old", published_at: "2026-11-01T00:00:00Z" }),
        notice({ id: "new", published_at: "2026-11-10T00:00:00Z" }),
        notice({ id: "pin", pinned: true, published_at: "2026-10-01T00:00:00Z" }),
        notice({ id: "sec", scope: "section", section_id: "s" }),
        notice({ id: "gone", deleted_at: "2026-11-02T00:00:00Z" }),
        notice({ id: "exp", expires_at: "2026-11-15T00:00:00Z" }),
      ],
      "2026-11-20T00:00:00Z",
    );
    expect(list.map((n) => n.id)).toEqual(["pin", "new", "old"]);
    expect(visibleNotices(list, "2026-11-05T00:00:00Z").map((n) => n.id)).toEqual(["new"]);
  });

  it("marks notices read up to a moment", () => {
    const n = notice({ published_at: "2026-11-10T00:00:00Z" });
    expect(noticeUnread(n, null)).toBe(true);
    expect(noticeUnread(n, "2026-11-11T00:00:00Z")).toBe(false);
    expect(laterIso("2026-11-01T00:00:00Z", "2026-11-02T00:00:00Z")).toBe("2026-11-02T00:00:00Z");
    expect(laterIso(null, "x")).toBe("x");
    expect(laterIso(null, null)).toBeNull();
  });
});

describe("CR directory", () => {
  const cr = (section: string, user: string, name: string, semester = "s1"): SectionCrRow => ({
    section_id: section,
    semester_id: semester,
    user_id: user,
    full_name: name,
  });
  const labels: Record<string, string> = { a: "61-A", b: "61-B", c: "62-A" };
  const label = (id: string) => labels[id] ?? "";

  it("groups every section's CRs, A–Z, this semester only", () => {
    const groups = crDirectory(
      [
        cr("b", "u2", "Zed"),
        cr("a", "u1", "Rafi"),
        cr("a", "u3", "Anika"),
        cr("c", "u4", "Old", "s0"),
        { ...cr("c", "u5", "Gone"), deleted_at: "x" },
      ],
      "s1",
      label,
    );
    expect(groups.map((g) => g.label)).toEqual(["61-A", "61-B"]);
    expect(groups[0]!.crs.map((c) => c.full_name)).toEqual(["Anika", "Rafi"]);
  });

  it("keeps older terms when CR terms do not expire, and filters", () => {
    const groups = crDirectory(
      [cr("c", "u4", "Old", "s0"), cr("a", "u1", "Rafi")],
      "s1",
      label,
      true,
    );
    expect(groups.map((g) => g.label)).toEqual(["61-A", "62-A"]);
    expect(filterCrDirectory(groups, "62").map((g) => g.label)).toEqual(["62-A"]);
    expect(filterCrDirectory(groups, "raf")[0]!.crs.map((c) => c.full_name)).toEqual(["Rafi"]);
    expect(filterCrDirectory(groups, "")).toHaveLength(2);
  });

  it("groups the list by batch, then section", () => {
    const groups = crDirectory(
      [cr("c", "u4", "Mim"), cr("b", "u2", "Zed"), cr("a", "u1", "Rafi")],
      "s1",
      label,
    );
    const batchOf: Record<string, string> = { a: "b61", b: "b61", c: "b62" };
    const byBatch = crDirectoryByBatch(
      groups,
      (id) => batchOf[id] ?? null,
      (id) => id.slice(1),
    );
    expect(byBatch.map((b) => b.label)).toEqual(["61", "62"]);
    expect(byBatch[0]!.sections.map((s) => s.label)).toEqual(["61-A", "61-B"]);
    expect(byBatch[1]!.sections[0]!.crs[0]!.full_name).toBe("Mim");
  });
});

describe("home cards", () => {
  it("adds quick access after deadlines to an older saved list", () => {
    expect(homeCardOrder(["next_class", "today", "exams", "deadlines", "version_banner"])).toEqual([
      "next_class",
      "today",
      "exams",
      "deadlines",
      "quick_access",
      "version_banner",
    ]);
    expect(homeCardOrder(["today"])).toEqual(["today", "quick_access"]);
    expect(homeCardOrder(["quick_access", "today"])).toEqual(["quick_access", "today"]);
  });
});

describe("class parts", () => {
  const names = {
    batch: (id: string | null | undefined) => (id === "b61" ? "61" : ""),
    batchOfSection: () => "b61",
    section: () => "61-A",
    labGroup: () => "A1",
  };
  it("splits batch, section and lab", () => {
    expect(classParts(names, { sectionId: "s", labGroupId: "l" })).toEqual({
      batch: "61",
      section: "A",
      lab: "A1",
    });
    expect(classParts(names, null)).toBeNull();
  });
});

describe("developer", () => {
  it("has clickable links", () => {
    for (const l of DEVELOPER.links) expect(l.url).toMatch(/^(https:\/\/|mailto:)/);
  });
});
