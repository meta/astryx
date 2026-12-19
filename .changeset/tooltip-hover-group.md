---
'@astryxdesign/core': patch
---

[fix] Tooltip: while one tooltip is open, moving the pointer to another tooltip's trigger opens that tooltip at once and closes the first, instead of waiting the show delay again. Once no tooltip is open, the next one waits the delay as before. A controlled or pinned tooltip keeps its own state. Thanks to @SemihSan for the approach.
@SemihSan @cixzhang
