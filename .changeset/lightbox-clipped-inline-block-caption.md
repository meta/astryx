---
'@astryxdesign/core': patch
---

[fix] Lightbox: an open caption that ends in an inline-block that clips its overflow, such as a chip whose text ends in an ellipsis, keeps its text's lines when the window widens. Such a box sits on its bottom margin edge, so its line is taller, and "less" used to push it onto a new line. Reported by @vjeux.

@cixzhang
