---
'@astryxdesign/core': patch
---

[fix] Timestamp: `system_date_time` keeps its date before its time on a right-to-left page, as in `2026-03-21 14:51:00`. The other `system_*` formats and `unix_seconds` already read in order and now carry `dir="ltr"` as well. Each hover card value takes the direction of its own format: text the locale writes takes the locale's direction, and an ISO or Unix-seconds value reads left to right. A caller's `dir` on the timestamp still wins, and alignment follows the page.

@cixzhang
