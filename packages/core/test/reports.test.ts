/** ME-6, ADM-REP-1: report form, switches, insert row, refusals, admin links. */
import { describe, expect, it } from "vitest";
import {
  canReport,
  issueReportForm,
  issueReportRow,
  reportError,
  reportLinks,
  reportsOn,
  reportStatusForm,
} from "../src/reports/issues";

const support = { contact_email: null, report_issue_enabled: true };

describe("reportsOn", () => {
  it("needs both the flag and the setting", () => {
    expect(reportsOn([], support)).toBe(true);
    expect(reportsOn([{ key: "report_issue", enabled: false }], support)).toBe(false);
    expect(reportsOn([], { ...support, report_issue_enabled: false })).toBe(false);
    expect(
      reportsOn([{ key: "report_issue", enabled: true, deleted_at: "2026-11-01" }], support),
    ).toBe(false);
  });
});

describe("issueReportForm", () => {
  it("accepts a kind with an optional message", () => {
    expect(issueReportForm.parse({ kind: "wrong_room", message: "  " })).toEqual({
      kind: "wrong_room",
      message: null,
    });
    expect(issueReportForm.parse({ kind: "wrong_time", message: " 09:50 " }).message).toBe("09:50");
  });

  it("returns codes for a missing kind, a long message and an empty 'other'", () => {
    const code = (v: unknown) => issueReportForm.safeParse(v).error?.issues[0]?.message ?? "ok";
    expect(code({ kind: "", message: "" })).toBe("kind");
    expect(code({ kind: "other", message: "" })).toBe("message");
    expect(code({ kind: "other", message: "x".repeat(501) })).toBe("long");
    expect(code({ kind: "other", message: "Lab moved" })).toBe("ok");
  });
});

describe("issueReportRow", () => {
  it("keeps the class slot, the exception and the date", () => {
    expect(
      issueReportRow("u1", { classSlotId: null, exceptionId: "e1" }, "2026-11-28", {
        kind: "wrong_room",
        message: null,
      }),
    ).toEqual({
      user_id: "u1",
      class_slot_id: null,
      exception_id: "e1",
      class_date: "2026-11-28",
      kind: "wrong_room",
      message: null,
    });
    expect(canReport({ classSlotId: null, exceptionId: null })).toBe(false);
    expect(canReport({ classSlotId: "s1", exceptionId: null })).toBe(true);
  });
});

describe("reportError", () => {
  it("maps duplicates and policy refusals", () => {
    expect(reportError({ code: "23505", message: "duplicate key" })).toBe("already");
    expect(reportError({ code: "42501", message: "new row violates row-level security" })).toBe(
      "off",
    );
    expect(reportError({ message: "network" })).toBe("generic");
    expect(reportError(null)).toBe("generic");
  });
});

describe("reportStatusForm", () => {
  it("accepts the three statuses only", () => {
    const id = "6f1c7f0e-1d1e-4c55-9f7b-0b8f3a0c9d21";
    expect(reportStatusForm.safeParse({ id, status: "fixed" }).success).toBe(true);
    expect(reportStatusForm.safeParse({ id, status: "deleted" }).success).toBe(false);
    expect(reportStatusForm.safeParse({ id: "x", status: "open" }).success).toBe(false);
  });
});

describe("reportLinks", () => {
  const base = {
    versionId: "v1",
    versionStatus: "published",
    classSlotId: "c1",
    batchCode: "63",
    sectionName: "A",
    sectionId: "s1",
    date: "2026-11-30",
    today: "2026-11-28",
  };

  it("links the routine view and a class change for a coming date", () => {
    expect(reportLinks(base)).toEqual({
      version: "/admin/routine/versions/v1?batch=63&section=A",
      editor: null,
      exception: "/admin/routine/exceptions?section=s1&date=2026-11-30",
    });
  });

  it("opens the class in the editor for a draft, and no class change for a past date", () => {
    const l = reportLinks({ ...base, versionStatus: "draft", date: "2026-11-01" });
    expect(l.editor).toBe("/admin/routine/versions/v1/edit?batch=63&section=A&edit=c1");
    expect(l.exception).toBeNull();
  });

  it("has nothing to link without a version or section", () => {
    expect(
      reportLinks({
        ...base,
        versionId: null,
        sectionId: null,
        batchCode: null,
        sectionName: null,
      }),
    ).toEqual({ version: null, editor: null, exception: null });
  });
});
