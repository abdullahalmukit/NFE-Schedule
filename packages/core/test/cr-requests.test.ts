/** CR-1…CR-6, AC-3: apply / review / assign forms, switches, contact links. */
import { describe, expect, it } from "vitest";
import { crsOf, postTargets, type SectionCrRow } from "../src/academics/feed";
import {
  contactLinks,
  crApplyError,
  crApplyForm,
  crApplyRules,
  crAssignForm,
  crReviewForm,
  featureOn,
  otherSection,
} from "../src/cr/requests";
import { readSetting } from "../src/settings/schema";

const U = "11111111-1111-4111-8111-111111111111";
const U2 = "22222222-2222-4222-8222-222222222222";

describe("switches (CR-6)", () => {
  it("treats a missing flag as on and a disabled or deleted one as off", () => {
    expect(featureOn([], "cr_apply")).toBe(true);
    expect(featureOn([{ key: "cr_apply", enabled: false }], "cr_apply")).toBe(false);
    expect(featureOn([{ key: "cr_apply", enabled: true, deleted_at: "x" }], "cr_apply")).toBe(
      false,
    );
  });
  it("hides the feature when the flag is off and follows cr.policy otherwise", () => {
    const policy = readSetting("cr.policy", undefined);
    expect(crApplyRules(policy, false)).toBeNull();
    expect(crApplyRules(policy, true)).toEqual({
      open: true,
      anySection: true,
      requireMessage: false,
    });
    expect(
      crApplyRules({ ...policy, applications_open: false, allow_any_section: false }, true),
    ).toMatchObject({ open: false, anySection: false });
  });
});

describe("apply form (N-7)", () => {
  const contact = { phone: " 01711-000 000 ", email: " CR@Example.com " };
  it("trims, cleans the phone, lower-cases the email and checks the message rule", () => {
    expect(crApplyForm(false).parse({ section_id: U, message: " ", ...contact })).toEqual({
      section_id: U,
      message: null,
      phone: "01711000000",
      email: "cr@example.com",
    });
    expect(
      crApplyForm(true).safeParse({ section_id: U, message: "", ...contact }).error?.issues[0]
        ?.message,
    ).toBe("message");
    expect(
      crApplyForm(false).safeParse({ section_id: U, message: "x".repeat(501), ...contact }).success,
    ).toBe(false);
  });
  it("needs a phone and an email (CR list profile)", () => {
    const code = (v: Record<string, string>) =>
      crApplyForm(false).safeParse({ section_id: U, message: "", ...contact, ...v }).error
        ?.issues[0]?.message;
    expect(code({ phone: "" })).toBe("phone");
    expect(code({ phone: "call me" })).toBe("phone");
    expect(code({ email: "" })).toBe("email");
    expect(code({ email: "not-an-email" })).toBe("email");
  });
  it("maps server hints to message codes", () => {
    expect(crApplyError("ownSection")).toBe("ownSection");
    expect(crApplyError("pending")).toBe("pending");
    expect(crApplyError("student")).toBe("student");
    expect(crApplyError("weird")).toBe("generic");
    expect(crApplyError(null)).toBe("generic");
  });
});

describe("admin forms (A-10)", () => {
  it("reads a review", () => {
    expect(crReviewForm.parse({ id: U, approve: "1", note: " ok " })).toEqual({
      id: U,
      approve: true,
      note: "ok",
    });
    expect(crReviewForm.parse({ id: U, approve: "0" })).toEqual({
      id: U,
      approve: false,
      note: null,
    });
  });
  it("assigns a found user or an email, and needs one of them", () => {
    expect(crAssignForm.parse({ section_id: U, user_id: U2, email: "" })).toEqual({
      section_id: U,
      user_id: U2,
      email: null,
    });
    expect(
      crAssignForm.parse({ section_id: U, user_id: "", email: " Rafi@DIU.edu.bd " }).email,
    ).toBe("rafi@diu.edu.bd");
    expect(
      crAssignForm.safeParse({ section_id: U, user_id: "", email: "" }).error?.issues[0]?.message,
    ).toBe("person");
    expect(crAssignForm.safeParse({ section_id: U, email: "nope" }).success).toBe(false);
  });
  it("flags a request for another section", () => {
    expect(otherSection("b", "a")).toBe(true);
    expect(otherSection("a", "a")).toBe(false);
    expect(otherSection("a", null)).toBe(false);
  });
});

describe("contact (AC-3)", () => {
  it("builds call, SMS and WhatsApp links", () => {
    expect(contactLinks("01711000000")).toEqual({
      call: "tel:01711000000",
      sms: "sms:01711000000",
      whatsapp: "https://wa.me/8801711000000",
    });
    expect(contactLinks("+880 1711-000000")).toEqual({
      call: "tel:+8801711000000",
      sms: "sms:+8801711000000",
      whatsapp: "https://wa.me/8801711000000",
    });
    expect(contactLinks("")).toBeNull();
    expect(contactLinks(null)).toBeNull();
  });
});

describe("CR terms across semesters (CR-4)", () => {
  const rows: SectionCrRow[] = [
    { section_id: "A", semester_id: "now", user_id: U, full_name: "Rafi" },
    { section_id: "A", semester_id: "old", user_id: U2, full_name: "Old" },
  ];
  it("keeps last semester's CRs when terms do not expire", () => {
    expect(crsOf(rows, "A", "now").map((r) => r.full_name)).toEqual(["Rafi"]);
    expect(crsOf(rows, "A", "now", true).map((r) => r.full_name)).toEqual(["Rafi", "Old"]);
    const base = {
      userId: U2,
      facultyId: null,
      semesterId: "now",
      sectionCrs: rows,
      versions: [],
      slots: [],
    };
    expect(postTargets(base)).toEqual([]);
    expect(postTargets({ ...base, anySemester: true })).toEqual([{ sectionId: "A", role: "cr" }]);
  });
});
