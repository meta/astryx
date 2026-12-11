---
'@astryxdesign/core': patch
---

[fix] Table: in Safari, opening a row's detail panel in a long table with `animatedLayout` no longer freezes the page for several seconds before the rows glide. Each moving cell now draws its own part of the row's divider during the glide. In a table that truncates text, that divider can sit up to one pixel higher until the glide ends.

@cixzhang
