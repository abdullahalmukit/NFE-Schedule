import { describe, expect, it } from "vitest";
import { signupReviewForm, userSearch, userStatusForm, userTab } from "../src/admin/users";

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
});
