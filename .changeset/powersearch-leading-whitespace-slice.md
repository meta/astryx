---
'@astryxdesign/core': patch
---

[fix] `PowerSearch`: field-prefixed value suggestions now slice after leading whitespace and Unicode labels whose lowercase form changes length, instead of leaking characters from the field or operator prefix into the filter value or dropping matching enum suggestions.

@Geervan

