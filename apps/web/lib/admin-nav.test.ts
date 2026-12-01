import { describe, expect, it } from "vitest";
import { activeAdminHref, adminHref } from "./admin-nav";

const slugs = ["", "routine", "routine/views", "routine/exceptions", "users", "settings"];

describe("admin menu active link", () => {
  it("builds links", () => {
    expect(adminHref("")).toBe("/admin");
    expect(adminHref("routine/views")).toBe("/admin/routine/views");
  });

  it("marks the dashboard only on /admin", () => {
    expect(activeAdminHref("/admin", slugs)).toBe("/admin");
    expect(activeAdminHref("/admin/unknown", slugs)).toBeNull();
  });

  it("marks the most specific link", () => {
    expect(activeAdminHref("/admin/routine", slugs)).toBe("/admin/routine");
    expect(activeAdminHref("/admin/routine/versions/1/edit", slugs)).toBe("/admin/routine");
    expect(activeAdminHref("/admin/routine/views", slugs)).toBe("/admin/routine/views");
    expect(activeAdminHref("/admin/settings/texts", slugs)).toBe("/admin/settings");
  });

  it("does not match a link that is only a text prefix", () => {
    expect(activeAdminHref("/admin/usersx", slugs)).toBeNull();
  });
});
