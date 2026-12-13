---
'@astryxdesign/core': patch
---

[fix] Table: in Safari on iOS, opening a row's detail panel in a long table with `animatedLayout` no longer freezes the page for several seconds before the rows glide. Each moving cell now draws its own part of the row's divider during the glide.

@cixzhang
