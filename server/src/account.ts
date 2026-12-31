export type LoginAttempt = { failedAttempts: number; lockedUntil: number };

export function recordFailedLogin(attempt: LoginAttempt, now: number, lockThreshold = 5, lockMs = 15 * 60_000): LoginAttempt {
  const failedAttempts = Math.max(0, attempt.failedAttempts) + 1;
  return {
    failedAttempts,
    lockedUntil: failedAttempts >= lockThreshold ? now + lockMs : 0,
  };
}

export function loginIsLocked(lockedUntil: number, now: number): boolean {
  return Number.isFinite(lockedUntil) && lockedUntil > now;
}

export function validateUsername(username: string): boolean {
  return /^\S{2,16}$/.test(username);
}

export function validatePassword(password: string): boolean {
  return password.length >= 8 && password.length <= 32;
}

export function validateStallName(name: string): boolean {
  return name.length > 0 && name.length <= 12 && !/[\u0000-\u001f\u007f]/.test(name);
}
