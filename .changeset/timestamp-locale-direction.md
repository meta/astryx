---
'@astryxdesign/core': patch
---

[fix] Timestamp: a date or time the locale writes now keeps its character order on a page of the other direction. German text on a right-to-left page and Arabic, Hebrew or Persian text on a left-to-right page no longer reorder. The time element takes the locale's direction, a caller's `dir` wins, and alignment follows the page. The `system_*` and `unix_seconds` formats are unchanged.

@cixzhang
