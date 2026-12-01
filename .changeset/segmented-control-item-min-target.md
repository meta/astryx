---
'@astryxdesign/core': patch
---

[fix] SegmentedControl: a labelled segment no longer shrinks below 24 CSS px wide when its label truncates, so every segment keeps the WCAG 2.5.8 minimum target. Where the segments cannot fit at that width, the control grows past its container instead.

@cixzhang
