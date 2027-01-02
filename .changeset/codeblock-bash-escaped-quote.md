---
'@astryxdesign/core': patch
---

[fix] `CodeBlock`: in shell code, a quote escaped with a backslash, as in `it\'s` or `'it'\''s'`, no longer starts a string that colors the code after it.

@prathameshfuke
