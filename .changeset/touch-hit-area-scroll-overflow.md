---
'@astryxdesign/core': patch
---

[fix] Under a coarse pointer, a non-sticky control's measured touch hit area now stops at the content edge of its nearest scroll or clip container below the page root that script can reach from the control, so a short non-sticky control measured at the end of a fitting `ScrollableArea` no longer makes it scroll. A control that content later moves to the end without a resize keeps its earlier hit area until it is measured again, and a control in a `position: sticky` element is measured at its current viewport rect rather than its in-flow position. The page's own scroller, a container inside a closed shadow root around a slotted light-DOM control, and hit areas drawn only in CSS are not changed.

@jiunshinn
