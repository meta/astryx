---
'@astryxdesign/core': patch
---

[fix] `CodeBlock`: in HTML, XML and SVG code, an apostrophe or quote right after a letter or digit, as in `Don't` or `5'10"`, no longer starts a string that colors the rest of the line.

@rudycelekli
