---
'@astryxdesign/core': patch
---

[fix] In the touch modes (any `presentation` but `"popover"`), once an open DropdownMenu has entered, a finger's or a pen's tap outside it closes it at its lift and reaches nothing beneath it in the menu's document, as a native menu's does: the control under the finger no longer gets its press, compatibility mouse events or click. After the entrance, a pan outside closes the menu as it begins, and the page still scrolls and zooms. MoreMenu, which is built on DropdownMenu, works the same way. A mouse keeps its behavior.

@vjeux
