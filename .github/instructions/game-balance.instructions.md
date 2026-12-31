---
applyTo: "client/src/**/*.{ts,tsx},server/src/**/*.{ts,tsx}"
---

# Night Market Balance Tuning Workflow

When modifying economy, challenge, or reputation logic, keep gameplay feel stable and make changes traceable.

1. Preserve existing player-facing style and pacing unless explicitly asked to change them.
2. Before editing formulas, identify affected variables across client and server (`prep`, `pricePcts`, `capacity`, `reputation`, `challenge`).
3. Keep deterministic server-side settlement (`server/src/core.ts`) as the source of truth.
4. Prefer coefficient changes and bounded adjustments over structural rewrites.
5. Always keep guardrails for invalid numbers (NaN, Infinity, negative values) and clamp safely.
6. When adding a balancing parameter, give it a clear default that preserves current behavior.
7. Update related tests in `server/src/core.test.ts` (and client tests if needed) to cover the changed balance rule.
8. Do not silently alter save-data schema; any new field must be backward-compatible.
