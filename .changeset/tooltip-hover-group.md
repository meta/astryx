---
'@astryxdesign/core': patch
---

[fix] Tooltip: while a tooltip that the pointer opened is still open, moving the pointer to another tooltip's trigger in the same document opens it at once, instead of waiting the show delay again. The first tooltip closes unless it is controlled or pinned. Once no such tooltip is open, the next one waits the delay as before. Thanks to @SemihSan for the approach.
@SemihSan @cixzhang
