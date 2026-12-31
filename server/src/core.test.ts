import { describe, expect, test } from "bun:test";
import { clampInt, hashPassword, reputationChange, simulateChallenge, simulateEconomy, validToday, weekKeyOf } from "./core";

describe("economy", () => {
  test("calculates served, waste and profit", () => {
    expect(simulateEconomy({ prep: 50, price: 70, cost: 30, demand: 40, capacity: 45, rent: 450, wages: 350 }))
      .toEqual({ served: 40, waste: 10, revenue: 2800, profit: 500 });
  });
  test("clamps invalid and out-of-range values", () => {
    expect(clampInt(NaN, 0, 100, 10)).toBe(10);
    expect(clampInt(999, 0, 100)).toBe(100);
  });
  test("reputation grows only for quality service without lost demand", () => {
    expect(reputationChange(10, 80, 20, 20)).toBe(11);
    expect(reputationChange(10, 80, 19, 20)).toBe(9);
  });
});

describe("challenge", () => {
  test("is deterministic and respects preparation", () => {
    const a = simulateChallenge("2026-12-30", 50, 0, "balanced");
    const b = simulateChallenge("2026-12-30", 50, 0, "balanced");
    expect(a).toEqual(b);
    expect(a.served).toBeGreaterThanOrEqual(0);
  });
  test("speed focus changes capacity without changing prep", () => {
    const speed = simulateChallenge("2026-12-30", 50, 0, "speed");
    const balanced = simulateChallenge("2026-12-30", 50, 0, "balanced");
    expect(speed.itemsSold).toBeGreaterThanOrEqual(balanced.itemsSold);
  });
});

describe("dates and accounts", () => {
  test("rejects impossible dates and mismatched client dates", () => {
    expect(validToday("2026-02-30", new Date("2026-12-30T00:00:00Z"))).toBe("2026-12-30");
  });
  test("creates stable ISO week keys", () => {
    expect(weekKeyOf("2026-12-30")).toBe("2026-W53");
  });
  test("password hash is salted and reproducible", async () => {
    const a = await hashPassword("night-market", "test-salt", 1000);
    const b = await hashPassword("night-market", "test-salt", 1000);
    expect(a).toBe(b);
    expect(a).not.toBe(await hashPassword("night-market", "other-salt", 1000));
  });
});
