import { describe, expect, test } from "bun:test";
import { loginIsLocked, recordFailedLogin, validatePassword, validateStallName, validateUsername } from "./account";

describe("account validation", () => {
  test("validates username, password and stall name", () => {
    expect(validateUsername("night_king")).toBe(true);
    expect(validateUsername("bad name")).toBe(false);
    expect(validatePassword("12345678")).toBe(true);
    expect(validatePassword("1234567")).toBe(false);
    expect(validateStallName("夜市老攤")).toBe(true);
    expect(validateStallName("bad\nname")).toBe(false);
  });

  test("locks after five failures and unlocks at time", () => {
    let attempt = { failedAttempts: 0, lockedUntil: 0 };
    for (let i = 0; i < 5; i++) attempt = recordFailedLogin(attempt, 1000);
    expect(attempt.failedAttempts).toBe(5);
    expect(loginIsLocked(attempt.lockedUntil, attempt.lockedUntil - 1)).toBe(true);
    expect(loginIsLocked(attempt.lockedUntil, attempt.lockedUntil)).toBe(false);
  });
});
