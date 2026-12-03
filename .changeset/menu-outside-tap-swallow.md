---
'@astryxdesign/core': patch
---

[fix] In the touch modes (any `presentation` but `"popover"`), under a finger or a pen: a touch outside an open DropdownMenu now reaches nothing beneath it, as a native menu's does; the control under the finger no longer gets its press, compatibility mouse events or click; a tap closes the menu at its lift and a pan as it begins, and the page still scrolls and zooms. A mouse keeps its behavior.

@vjeux
