---
'@astryxdesign/core': patch
---

[fix] CommandPalette ends the searches still waiting on a search source it replaces while open, so the new source's results show and the palette stops looking busy. It still ends them when it closes or unmounts.

@cixzhang
