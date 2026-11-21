import { describe, expect, it } from "vitest";
import { chunk, deadExpoTokens, expoMessages, groupTargets, pushData } from "./push";

describe("push helpers", () => {
  it("builds the data every push carries", () => {
    expect(pushData({ id: "e1", kind: "notice", data: { id: "n1", table: "notices" } })).toEqual({
      sync: true,
      kind: "notice",
      event_id: "e1",
      id: "n1",
    });
    expect(pushData({ id: "e2", kind: "cr_status", data: {} })).toEqual({
      sync: true,
      kind: "cr_status",
      event_id: "e2",
    });
  });

  it("groups devices by kind and language without duplicates", () => {
    const groups = groupTargets([
      { token: "a", kind: "expo", locale: "bn" },
      { token: "a", kind: "expo", locale: "bn" },
      { token: "b", kind: "expo", locale: "en" },
      { token: "c", kind: "expo", locale: "xx" },
      { token: "{}", kind: "webpush", locale: "bn" },
      { token: "d", kind: "sms", locale: "en" },
    ]);
    expect(groups).toEqual([
      { kind: "expo", locale: "bn", tokens: ["a"] },
      { kind: "expo", locale: "en", tokens: ["b", "c"] },
      { kind: "webpush", locale: "bn", tokens: ["{}"] },
    ]);
  });

  it("makes one Expo message per device in batches of 100", () => {
    const tokens = Array.from({ length: 230 }, (_, i) => `t${i}`);
    const msgs = expoMessages(
      tokens,
      { title: "T", body: "B" },
      pushData({ id: "e", kind: "notice" }),
    );
    expect(msgs[0]).toMatchObject({ to: "t0", title: "T", body: "B", channelId: "default" });
    expect(chunk(msgs, 100).map((c) => c.length)).toEqual([100, 100, 30]);
  });

  it("finds devices Expo no longer knows", () => {
    const msgs = [{ to: "a" }, { to: "b" }, { to: "c" }];
    expect(
      deadExpoTokens(msgs, [
        { status: "ok" },
        { status: "error", details: { error: "DeviceNotRegistered" } },
        { status: "error", details: { error: "MessageRateExceeded" } },
      ]),
    ).toEqual(["b"]);
  });
});
