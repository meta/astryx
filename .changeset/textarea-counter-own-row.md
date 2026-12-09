---
'@astryxdesign/core': patch
---

[fix] TextArea: the character counter has its own row below the text, so a value longer than `rows` never runs under the count, scrolled anywhere and at any text size. The resize grip now sits at the text's bottom corner, just above the counter, and the scrollbar stops above it.

@cixzhang
