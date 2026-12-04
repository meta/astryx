---
'@astryxdesign/core': patch
---

[fix] In the touch modes (any `presentation` but `"popover"`), when DropdownMenu shows its anchored menu rather than a bottom sheet, once that menu has entered, a finger's or a pen's tap outside it, and outside any closed shadow root that holds it, closes it at its lift, as a native menu's does, and no control beneath it in the menu's document that acts on a click gets that tap: its press, compatibility mouse events and click no longer arrive. A native control whose default action runs on the touch itself rather than on a click, such as a range input, a select, or a date or color picker, can still act on that touch. After the entrance, a pan there closes the menu as it begins, and the page still scrolls and zooms. MoreMenu, which is built on DropdownMenu, works the same way. A mouse keeps its behavior.

@vjeux
