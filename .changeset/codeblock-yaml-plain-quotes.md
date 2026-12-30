---
'@astryxdesign/core': patch
---

[fix] `CodeBlock`: in YAML code, an apostrophe or quote inside an unquoted value, as in `don't`, no longer colors the rest of the line as a string, and a backslash no longer escapes the closing quote of a single-quoted value.

@rudycelekli
