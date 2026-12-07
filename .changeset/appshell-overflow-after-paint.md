---
'@astryxdesign/core': patch
---

[perf] An AppShell with `height="fill"` checks whether main overflows in a task after the browser paints, not in a frame callback, so the check no longer lays the page out before the browser does. Main still becomes a keyboard stop exactly while it scrolls.
