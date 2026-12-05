---
'@astryxdesign/core': patch
---

[fix] SegmentedControl: a labelled segment no longer shrinks below 24 CSS px wide when its label truncates, so every segment keeps the WCAG 2.5.8 minimum target. Where the segments cannot fit at that width, they scroll sideways inside the control's track, each showing its whole label: a finger swipe, a trackpad, the track's thin scrollbar or Shift with the mouse wheel scrolls them, and a segment that takes focus scrolls into view. While the track scrolls, the selected surface is not dragged; a tap, a click or the keyboard selects, and a press that ends on another segment selects the one under the pointer on the track's visible part and brings it into view. Icon-only segments keep their size, and a control of them that is wider than its container scrolls too, where it used to run past the container.

@cixzhang
