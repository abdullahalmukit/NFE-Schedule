import { describe, expect, it } from "vitest";
import { errorTrackingOptions } from "../src/monitoring/error-tracking";

describe("errorTrackingOptions", () => {
  it("is off without a DSN", () => {
    expect(errorTrackingOptions({}).enabled).toBe(false);
    expect(errorTrackingOptions({ dsn: "  " }).enabled).toBe(false);
    expect(errorTrackingOptions({ dsn: null }).dsn).toBeUndefined();
  });

  it("is on with a DSN and keeps personal data out", () => {
    const o = errorTrackingOptions({
      dsn: " https://key@o1.ingest.sentry.io/2 ",
      environment: "preview",
      release: "abc123",
    });
    expect(o).toEqual({
      dsn: "https://key@o1.ingest.sentry.io/2",
      enabled: true,
      environment: "preview",
      release: "abc123",
      sendDefaultPii: false,
      tracesSampleRate: 0,
    });
  });

  it("defaults the environment to development", () => {
    expect(errorTrackingOptions({ dsn: "x", environment: "" }).environment).toBe("development");
  });
});
