---
'@astryxdesign/core': patch
---

[fix] Drawer returns focus to the element that opened it only when focus would otherwise be lost. Focus that a person or the page moves to another element outside a drawer without a scrim while it slides out, such as a field on the page, stays there. In a page that a frame of another origin embeds, focus that moves to the embedding page still returns to the element that opened the drawer.

@vjeux
