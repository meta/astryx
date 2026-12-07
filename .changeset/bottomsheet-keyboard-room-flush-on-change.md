---
'@astryxdesign/core': patch
---

[perf] A Tall `BottomSheet` makes React commit its keyboard room at once only when that room changes. A reveal that leaves the room as it is, as with no keyboard up, no longer flushes React's pending updates. In a test that runs animation frames at once, it also no longer logs React's "flushSync was called from inside a lifecycle method" error.

@vjeux
