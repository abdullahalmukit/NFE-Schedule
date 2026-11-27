import { describe, expect, it } from "vitest";
import { createSerialQueue } from "../src/sync/serial";

const tick = () => new Promise((r) => setTimeout(r, 1));

describe("serial queue (phone SQLite transactions)", () => {
  it("never runs two tasks at once and keeps their order", async () => {
    const queue = createSerialQueue();
    let open = 0;
    let most = 0;
    const order: number[] = [];
    const task = (n: number) => async () => {
      open += 1;
      most = Math.max(most, open);
      await tick();
      await tick();
      order.push(n);
      open -= 1;
      return n;
    };
    const results = await Promise.all([1, 2, 3, 4].map((n) => queue(task(n))));
    expect(results).toEqual([1, 2, 3, 4]);
    expect(order).toEqual([1, 2, 3, 4]);
    expect(most).toBe(1);
  });

  it("keeps going after a task fails", async () => {
    const queue = createSerialQueue();
    const failed = queue(async () => {
      await tick();
      throw new Error("boom");
    });
    const next = queue(async () => "ok");
    await expect(failed).rejects.toThrow("boom");
    await expect(next).resolves.toBe("ok");
  });
});
