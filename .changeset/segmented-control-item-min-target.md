---
'@astryxdesign/core': patch
---

[fix] SegmentedControl: a labelled segment no longer shrinks below 24 CSS px wide when its label truncates, so every segment keeps the WCAG 2.5.8 minimum target. Where the segments cannot fit at that width, they scroll sideways inside the control, each showing its whole label: a finger or pen swipe or a trackpad scrolls them, and a segment that takes focus scrolls into view. While the control scrolls, the selected surface is not dragged; a tap, a click or the keyboard selects.

@cixzhang
