---
'@astryxdesign/core': patch
---

[fix] BaseTypeahead ignores an auto-repeated Enter keydown while its list is open, as the menus do. After a pick from its focus list, Tokenizer keeps the list open and moves the highlight. Holding Enter there added one result for every repeat. A held Enter now adds at most one.

@dante01yoon
