---
'@astryxdesign/core': patch
---

[fix] CommandPalette ignores the auto-repeat of a held Enter. When a palette opens with a result already highlighted, as it can with a `value`, an Enter still held from opening it no longer picks that result and closes the palette.

@dante01yoon
