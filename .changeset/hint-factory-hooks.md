---
'@astryxdesign/cli': patch
---

[fix] `astryx hook` opens a `create…` factory whose doc names its own `use…` hook (`createAnimator`, `createDragToSnapPoints`, `createPanGesture`), though `hook --list` leaves it out. When `astryx template` or `astryx docs` misses such a name, the suggestions now include `astryx hook <name>`, as they already do for other hooks and factories, and an unknown command with that name (`astryx createAnimator`) points to `astryx hook <name>` instead of only `astryx help`.

@dante01yoon
