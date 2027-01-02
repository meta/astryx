---
'@astryxdesign/core': patch
---

[fix] `Markdown`: a table written with Windows (CRLF) line endings shows the columns it declares. Every row grew an empty last cell before, because the carriage return at the end of the line hid the row's closing pipe.

@xkjr
