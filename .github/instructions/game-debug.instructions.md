---
applyTo: "client/src/**/*.{ts,tsx},server/src/**/*.{ts,tsx}"
---

# Night Market Debug Workflow

When diagnosing bugs, prioritize reproducibility and root cause over quick workarounds.

1. Reproduce the issue with the smallest path first (specific action, role, day/state, expected vs actual).
2. Trace the flow end-to-end: UI state -> API payload -> server action -> persistence -> response render.
3. Keep error handling explicit; do not swallow failures with broad catches or silent fallbacks.
4. For auth/session issues, verify token hash and lockout behavior are preserved.
5. For scene/interaction issues, verify both simulation state and visual state are consistent.
6. Fix root causes in shared logic before patching call sites.
7. Add or adjust regression tests for the exact failure path.
8. Keep telemetry/debug output minimal and remove temporary diagnostics after fix.
