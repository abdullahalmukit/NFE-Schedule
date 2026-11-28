import { describe, expect, it } from "vitest";
import { cronAuthorized } from "../src/admin/cron";

describe("cronAuthorized", () => {
  it("accepts the bearer secret", () => {
    expect(cronAuthorized("Bearer s3cret", "s3cret")).toBe(true);
  });

  it("refuses a wrong, missing or partial header", () => {
    expect(cronAuthorized("Bearer s3creT", "s3cret")).toBe(false);
    expect(cronAuthorized("s3cret", "s3cret")).toBe(false);
    expect(cronAuthorized("Bearer s3cret ", "s3cret")).toBe(false);
    expect(cronAuthorized(null, "s3cret")).toBe(false);
  });

  it("refuses everything when the server has no secret", () => {
    expect(cronAuthorized("Bearer ", undefined)).toBe(false);
    expect(cronAuthorized("Bearer ", "")).toBe(false);
  });
});
