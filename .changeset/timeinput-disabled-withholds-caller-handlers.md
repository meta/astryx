---
'@astryxdesign/core': patch
---

[fix] A disabled TimeInput no longer runs a caller's key, paste, pointer or click handlers on any surface; only `onFocus` and `onBlur` still run, as on a disabled DateInput, DateTimeInput or SegmentedControl.

@cixzhang
