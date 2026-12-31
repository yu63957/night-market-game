---
applyTo: "**/*.{ts,tsx,js,mjs,json}"
---

# Night Market Testing Workflow

When implementing or changing features, keep fast, repeatable coverage for core gameplay and account safety.

1. Prefer existing Bun test patterns; extend current test files before creating new suites.
2. Cover both normal and edge paths for economy settlement, challenge scoring, and reputation updates.
3. Keep account/security tests for validation, lockout, and token/session handling.
4. For data transforms and formatting helpers, assert deterministic outputs (dates, money, percentages).
5. When fixing a bug, add a regression test that fails before and passes after the fix.
6. Avoid brittle snapshot-style tests for fast-changing UI; focus on logic and contracts.
7. Keep tests isolated (no shared mutable global state across cases).
8. Use existing scripts only: `bun test`, `bun run typecheck`, and `bun run build` for final checks.
