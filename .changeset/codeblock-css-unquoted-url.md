---
'@astryxdesign/core': patch
---

[fix] `CodeBlock`: in CSS, SCSS and Less code, an unquoted `url(https://…)` is colored as a string. Before, everything after its `//` was colored as a comment.

@rudycelekli
