---
'@astryxdesign/core': patch
---

[fix] Inline Code, the chat composer's text and a pasted-text preview wrap long words with `overflow-wrap: anywhere` instead of the deprecated `word-break: break-word`. With default styling they wrap the same way as before.

Migration for Code a caller styles or fills: a `word-break: normal` set on Code (through `xstyle`, `style` or `className`) no longer keeps a long token whole; set `overflow-wrap: break-word` instead. An `overflow-wrap` set on Code now takes effect. An element inside Code that sets its own `overflow-wrap`, such as inline Markdown, now keeps a long token whole and can widen its column.

@cixzhang
