---
'@astryxdesign/core': patch
---

[fix] CodeBlock: a screen reader no longer reads the line numbers between the lines of code; they stay visible. A wrapped line now breaks at a space, and inside a word only when that word alone is wider than the line, instead of splitting words midway.

@cixzhang
