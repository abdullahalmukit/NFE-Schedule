import { describe, expect, it } from "vitest";
import {
  signupReviewForm,
  userEditForm,
  userSearch,
  userStatusForm,
  userTab,
} from "../src/admin/users";

const id = "6f1c2c3e-1d2a-4b5c-8d9e-0a1b2c3d4e5f";

describe("admin users", () => {
  it("picks a tab, pending by default", () => {
    expect(userTab(undefined)).toBe("pending");
    expect(userTab("alumni")).toBe("alumni");
    expect(userTab("x")).toBe("pending");
  });

  it("parses approve and reject", () => {
    expect(signupReviewForm.parse({ id, approve: "1" }).approve).toBe(true);
    expect(signupReviewForm.parse({ id, approve: "0" }).approve).toBe(false);
  });

  it("does not set an account back to pending", () => {
    expect(userStatusForm.safeParse({ id, status: "pending" }).success).toBe(false);
    expect(userStatusForm.safeParse({ id, status: "alumni" }).success).toBe(true);
  });

  it("cleans the search text", () => {
    expect(userSearch(" rahim,(x)%* ")).toBe("rahim  x");
    expect(userSearch(undefined)).toBe("");
  });

  describe("edit (ADM-USR-1)", () => {
    const sec = "7f1c2c3e-1d2a-4b5c-8d9e-0a1b2c3d4e5f";
    const lab = "8f1c2c3e-1d2a-4b5c-8d9e-0a1b2c3d4e5f";
    const fac = "9f1c2c3e-1d2a-4b5c-8d9e-0a1b2c3d4e5f";
    it("keeps a student's class and drops a faculty link", () => {
      expect(
        userEditForm.parse({
          id,
          account_type: "student",
          section_id: sec,
          lab_group_id: lab,
          faculty_id: fac,
        }),
      ).toEqual({
        id,
        account_type: "student",
        section_id: sec,
        lab_group_id: lab,
        faculty_id: null,
      });
    });
    it("needs a faculty record for a teacher and drops the class", () => {
      expect(
        userEditForm.safeParse({
          id,
          account_type: "faculty",
          section_id: sec,
          lab_group_id: "",
          faculty_id: "",
        }).success,
      ).toBe(false);
      expect(
        userEditForm.parse({
          id,
          account_type: "faculty",
          section_id: sec,
          lab_group_id: "",
          faculty_id: fac,
        }),
      ).toEqual({
        id,
        account_type: "faculty",
        section_id: null,
        lab_group_id: null,
        faculty_id: fac,
      });
    });
    it("needs a section with a lab group; empty means none", () => {
      const base = { id, account_type: "student", faculty_id: "" };
      expect(userEditForm.safeParse({ ...base, section_id: "", lab_group_id: lab }).success).toBe(
        false,
      );
      expect(
        userEditForm.parse({ ...base, section_id: "", lab_group_id: "" }).section_id,
      ).toBeNull();
    });
  });
});
