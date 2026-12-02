---
'@astryxdesign/core': patch
---

[fix] When a step of a modal `BottomSheetSwitcher` flow mounts a field with the `autoFocus` attribute as the flow opens, closing the flow now returns focus to the control that opened it instead of leaving it on the page body, when that control is an HTML element that had focus. A control that a click or tap left unfocused and a non-HTML control such as a focusable SVG element are not covered.

@cixzhang
