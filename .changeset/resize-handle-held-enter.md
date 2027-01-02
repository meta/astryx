---
'@astryxdesign/core': patch
---

[fix] ResizeHandle ignores the auto-repeat of a held Enter, so a held key collapses or restores a collapsible region once. A held Enter no longer collapses and restores it for as long as the key is down. Held arrow keys still keep resizing.

@dante01yoon
