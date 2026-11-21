import { describe, expect, it } from "vitest";
import { SETTINGS, readSetting } from "../settings/schema";
import {
  DEFAULT_NOTIFICATION_TEMPLATES,
  fillTemplate,
  formatClock,
  formatDay,
  mergeTemplates,
  notificationTarget,
  renderNotification,
  templateKeyOf,
  unreadCount,
} from "./texts";

const exception = (type: string, extra: Record<string, unknown> = {}) => ({
  kind: "class_exception",
  title: "Class cancelled",
  body: "Sun 22 Nov",
  data: {
    id: "x",
    table: "class_exceptions",
    type,
    course: "NFE-213",
    date: "2026-11-22",
    ...extra,
  },
});

describe("notification texts", () => {
  it("formats dates and times in both languages", () => {
    expect(formatDay("2026-11-22", "en")).toBe("Sun 22 Nov");
    expect(formatDay("2026-11-21", "bn")).toBe("শনি ২১ নভে");
    expect(formatDay("", "en")).toBe("");
    expect(formatClock("13:10:00", "en")).toBe("01:10");
    expect(formatClock("08:20", "bn")).toBe("০৮:২০");
  });

  it("drops empty placeholders with their separators", () => {
    expect(fillTemplate("{a} · {b} · {c}", { a: "A", b: "", c: "C" })).toBe("A · C");
    expect(fillTemplate("{a} · {b}", { a: "", b: "" })).toBe("");
    expect(fillTemplate("{a} → {b} {t}", { a: "Sun", b: "Mon", t: "" })).toBe("Sun → Mon");
  });

  it("picks the template from kind and data", () => {
    expect(templateKeyOf(exception("cancelled"))).toBe("class_cancelled");
    expect(templateKeyOf(exception("room_change"))).toBe("class_room_change");
    expect(templateKeyOf(exception("odd"))).toBeNull();
    expect(templateKeyOf({ kind: "cr_status", title: "CR access approved", body: "" })).toBe(
      "cr_approved",
    );
    expect(templateKeyOf({ kind: "cr_status", title: "CR request not approved", body: "" })).toBe(
      "cr_rejected",
    );
    expect(
      templateKeyOf({ kind: "signup_status", title: "Your account is approved", body: "" }),
    ).toBe("signup_approved");
    expect(templateKeyOf({ kind: "something_new", title: "T", body: "B" })).toBeNull();
  });

  it("renders a class change in the reader's language", () => {
    const en = renderNotification(exception("cancelled", { note: "Teacher is ill" }), "en");
    expect(en).toEqual({ title: "Class cancelled", body: "NFE-213 · Sun 22 Nov · Teacher is ill" });
    const bn = renderNotification(exception("cancelled"), "bn");
    expect(bn).toEqual({ title: "ক্লাস বাতিল", body: "NFE-213 · রবি ২২ নভে" });
    const moved = renderNotification(
      exception("rescheduled", { new_date: "2026-11-23", time: "13:10" }),
      "en",
    );
    expect(moved.body).toBe("NFE-213 · Sun 22 Nov → Mon 23 Nov 01:10");
    const makeup = renderNotification(
      exception("makeup", { time: "09:50", room: "AB4: 304" }),
      "en",
    );
    expect(makeup.body).toBe("NFE-213 · Sun 22 Nov 09:50 · AB4: 304");
  });

  it("keeps the author's text for notices and events", () => {
    const notice = { kind: "notice", title: "Lab closed", body: "No lab on Sunday", data: {} };
    expect(renderNotification(notice, "bn")).toEqual({
      title: "Lab closed",
      body: "No lab on Sunday",
    });
    const quiz = {
      kind: "academic_event",
      title: "Quiz: Chapter 3",
      body: "",
      data: { event_kind: "quiz", title: "Chapter 3", course: "NFE-213", date: "2026-11-24" },
    };
    expect(renderNotification(quiz, "bn")).toEqual({
      title: "কুইজ: Chapter 3",
      body: "NFE-213 · মঙ্গল ২৪ নভে",
    });
  });

  it("uses an admin's routine summary instead of the template body", () => {
    const base = { kind: "routine_published", title: "Routine updated", data: {} };
    expect(
      renderNotification(
        { ...base, body: "Your class routine has changed. Tap to see what changed." },
        "bn",
      ),
    ).toEqual({
      title: "রুটিন আপডেট হয়েছে",
      body: DEFAULT_NOTIFICATION_TEMPLATES.routine_published.body.bn,
    });
    expect(renderNotification({ ...base, body: "Lab B2 moves to Monday" }, "bn").body).toBe(
      "Lab B2 moves to Monday",
    );
  });

  it("shows the review note for CR and sign-up results", () => {
    const r = renderNotification(
      { kind: "cr_status", title: "CR request not approved", body: "Section has two CRs" },
      "bn",
    );
    expect(r).toEqual({ title: "সিআর আবেদন অনুমোদিত হয়নি", body: "Section has two CRs" });
  });

  it("falls back to the stored text for unknown kinds", () => {
    expect(renderNotification({ kind: "x", title: "T", body: "B" }, "bn")).toEqual({
      title: "T",
      body: "B",
    });
  });

  it("merges admin templates over the defaults", () => {
    const custom = {
      class_cancelled: {
        title: { en: "No class", bn: "ক্লাস নেই" },
        body: { en: "{course}", bn: "{course}" },
      },
      notice: { title: "broken" },
    };
    const t = mergeTemplates(custom);
    expect(t.class_cancelled.title.en).toBe("No class");
    expect(t.notice).toEqual(DEFAULT_NOTIFICATION_TEMPLATES.notice);
    expect(renderNotification(exception("cancelled"), "en", t)).toEqual({
      title: "No class",
      body: "NFE-213",
    });
  });

  it("reads the setting: old one-text shape falls back to the defaults", () => {
    expect(
      readSetting("notifications.templates", { routine_published: { en: "x", bn: "y" } }),
    ).toEqual(DEFAULT_NOTIFICATION_TEMPLATES);
    expect(SETTINGS["notifications.templates"].fields).toHaveLength(12 * 4);
  });

  it("maps a tap to a screen and counts unread", () => {
    expect(notificationTarget({ kind: "routine_published" })).toBe("changes");
    expect(notificationTarget({ kind: "notice" })).toBe("academics");
    expect(notificationTarget({ kind: "cr_status" })).toBe("cr");
    const list = [
      { id: "a", read: false },
      { id: "b", read: true },
      { id: "c", read: false },
    ];
    expect(unreadCount(list, new Set(["c"]))).toBe(1);
  });
});
