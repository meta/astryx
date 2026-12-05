---
'@astryxdesign/cli': patch
---

[fix] CLI: a `.hgignore` regexp pattern that backtracks catastrophically no longer hangs a command that edits files. Each match runs under a time limit; a path whose match runs past it is treated as protected, and the refusal names the `.hgignore` file, the line and the pattern. Real patterns match as before.

@Sunil56224972
@cixzhang
