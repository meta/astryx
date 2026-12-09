---
'@astryxdesign/core': patch
---

[fix] Inline Code, the chat composer's text and a pasted-text preview wrap long words with `overflow-wrap: anywhere` instead of the deprecated `word-break: break-word`. They wrap the same way as before.

Migration: a `word-break: normal` set on Code (through `xstyle`) no longer keeps a long token whole; set `overflow-wrap: break-word` instead. An `overflow-wrap` set on Code now takes effect.

@cixzhang
