---
'@astryxdesign/core': patch
---

[fix] Timestamp: the timestamp's own text, when the locale writes it, now keeps its character order on a page of the other direction: a German date on a right-to-left page and an Arabic, Hebrew or Persian date on a left-to-right page no longer reorder. For text the locale writes, the time element takes the locale's direction; a caller's `dir` wins, and alignment follows the page. The hover card's rows and the `system_*` and `unix_seconds` formats are unchanged.

@cixzhang
