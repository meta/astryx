---
'@astryxdesign/core': patch
---

[fix] `Timer`: an elapsed reading takes its locale's direction, so on a right-to-left page a reading in a left-to-right locale keeps its order (`34 Sek.` no longer reads `.Sek 34`), and on a left-to-right page an Arabic or Hebrew reading keeps its order too.
@cixzhang
