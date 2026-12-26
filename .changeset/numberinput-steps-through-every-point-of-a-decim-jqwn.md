---
'@astryxdesign/core': patch
---

[fix] `NumberInput` steps through every point of a decimal grid that starts at a non-zero `min`. With `min={5}` and `step={0.1}`, ArrowUp, the wheel and the increment stepper stopped at `5.1`, and the stepper showed as disabled; they now go on to `5.2`. Stepping down stalled the same way on other grids, such as at `10.3` with `min={10}`.
@xkjr
