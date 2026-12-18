---
'@astryxdesign/cli': patch
'@astryxdesign/theme-neutral': patch
---

[fix] The generated theme copies (Neutral palette refs, the CLI swatch table and the CLI palette engine) are built at install and pack instead of committed; the published packages are unchanged.
@cixzhang
