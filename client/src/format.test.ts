import { describe, expect, test } from "bun:test";
import { formatCompact, formatNumber, todayLocal } from "./format";

describe("client format helpers", () => {
  test("formats finite and invalid numbers safely", () => {
    expect(formatNumber(1234.6)).toBe("1,235");
    expect(formatNumber(NaN)).toBe("0");
  });
  test("uses compact wan notation above 10000", () => {
    expect(formatCompact(9999)).toBe("9,999");
    expect(formatCompact(12500)).toBe("1.3萬");
  });
  test("formats local date with padding", () => {
    expect(todayLocal(new Date(2026, 0, 2, 12))).toBe("2026-01-02");
  });
});
