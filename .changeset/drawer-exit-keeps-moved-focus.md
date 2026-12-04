---
'@astryxdesign/core': patch
---

[fix] Drawer returns focus to the element that opened it only when focus would otherwise be lost. Focus that a person or the page moves to another element outside a drawer without a scrim while it slides out, such as a field on the page, stays there.

@vjeux
