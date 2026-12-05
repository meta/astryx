---
'@astryxdesign/core': patch
---

[fix] Drawer returns focus to the element that opened it only when focus would otherwise be lost. Focus that a person or the page moves out of a drawer while it slides out stays there when it moves to an element on the drawer's page, or on a page of the same origin that holds that page in a frame, such as a field.

@vjeux
