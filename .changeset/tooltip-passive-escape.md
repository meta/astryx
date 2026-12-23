---
'@astryxdesign/core': patch
---

[fix] Escape closes the active overlay when a tooltip opened by hover or focus is still visible. For example, the copy button's tooltip no longer takes the first Escape after focus returns to a linked timestamp. A pinned or controlled-open tooltip keeps its place in the dismissal order.
