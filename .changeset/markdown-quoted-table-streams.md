---
'@astryxdesign/core': patch
---

[fix] `Markdown`: while an answer streams, a table inside a blockquote shows when it is the last block. It showed nothing until streaming stopped, because its rows were read with their `>` markers.

@cixzhang
