---
'@astryxdesign/core': patch
---

[fix] SegmentedControl: a labelled `sm` segment no longer shrinks below 24 CSS px wide when its label truncates (it stopped at 16 px; `md` and `lg` padding already kept 24 px), so every segment keeps the WCAG 2.5.8 minimum target. Where the segments cannot fit at that width, they scroll sideways inside the control's track, each showing its whole label: a finger swipe, a trackpad, the track's thin scrollbar or Shift with the mouse wheel scrolls them, and a segment that takes focus from the keyboard scrolls into view. While the track scrolls, the selected surface is not dragged; a tap, a click or the keyboard selects, and a press that ends on another segment selects the one under the pointer on the track's visible part, highlighted while the pointer drags, and brings it into view; a held press does not lift the selected surface, and a segment a press focuses comes into view when the press ends. While the track scrolls, a tap counts on the track's box: the segments' touch bands outside it are clipped. Icon-only segments keep their size; while the track scrolls their focus ring sits inside them, as a labelled segment's does, and a control of them that is wider than its container scrolls too, where it used to run past the container.

@cixzhang
