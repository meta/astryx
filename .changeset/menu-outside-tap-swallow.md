---
'@astryxdesign/core': patch
---

[fix] In the touch modes (any `presentation` but `"popover"`), when DropdownMenu shows its anchored menu rather than a bottom sheet, once that menu has entered, a finger's or a pen's tap outside it, and outside any closed shadow root that holds it, closes it at its lift and reaches nothing beneath it in the menu's document, as a native menu's does: the control under the finger no longer gets its press, compatibility mouse events or click. After the entrance, a pan there closes the menu as it begins, and the page still scrolls and zooms. MoreMenu, which is built on DropdownMenu, works the same way. A mouse keeps its behavior.

@vjeux
