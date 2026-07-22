import { describe, expect, it } from "vitest";
import { clampConcurrency, computeDelayBounds, RateLimiter } from "./rate-limit.js";

describe("computeDelayBounds", () => {
  it("returns min=base and max=base+jitter", () => {
    expect(computeDelayBounds(1000, 250)).toEqual({ min: 1000, max: 1250 });
    expect(computeDelayBounds(500, 0)).toEqual({ min: 500, max: 500 });
  });
});

describe("clampConcurrency", () => {
  it("clamps to 1–10 by default", () => {
    expect(clampConcurrency(0)).toBe(1);
    expect(clampConcurrency(2)).toBe(2);
    expect(clampConcurrency(99)).toBe(10);
  });
});

describe("RateLimiter", () => {
  it("never exceeds max concurrency", async () => {
    const limiter = new RateLimiter(2, 5, 0);
    let concurrent = 0;
    let peak = 0;

    const tasks = Array.from({ length: 6 }, () =>
      limiter.schedule(async () => {
        concurrent += 1;
        peak = Math.max(peak, concurrent);
        await new Promise((r) => setTimeout(r, 20));
        concurrent -= 1;
      }),
    );

    await Promise.all(tasks);
    expect(peak).toBeLessThanOrEqual(2);
  });
});
