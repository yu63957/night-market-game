export function readJson<T>(key: string, validate?: (value: unknown) => value is T): T | null {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return null;
    const value: unknown = JSON.parse(raw);
    if (validate) return validate(value) ? value : null;
    return value as T;
  } catch {
    return null;
  }
}

export function writeJson(key: string, value: unknown): boolean {
  try {
    localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

export function removeStorage(key: string): void {
  try { localStorage.removeItem(key); } catch { /* private mode */ }
}

export function readNumberMap(value: unknown, allowedIds: Set<string>, min = 0, max = 10000): Record<string, number> {
  if (!value || typeof value !== "object" || Array.isArray(value)) return {};
  const out: Record<string, number> = {};
  for (const [id, raw] of Object.entries(value as Record<string, unknown>)) {
    if (!allowedIds.has(id) || typeof raw !== "number" || !Number.isFinite(raw)) continue;
    out[id] = Math.max(min, Math.min(max, Math.trunc(raw)));
  }
  return out;
}
