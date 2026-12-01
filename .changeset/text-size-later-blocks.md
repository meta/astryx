---
'@astryxdesign/core': patch
---

[fix] A theme adaptation that sets a font size in its Text `size` rule keeps it when a later matching adaptation restyles a Text `type`, and inside a media surface (`onDark`, `onLight`) that restyles a type. Before, the later block wrote the root theme's size font size (or Core's token) over the adaptation's. Between adaptations, the last matching size write wins; a media surface's own size font size still wins over an adaptation's.

Reported by @ejc3.

@cixzhang
