---
'@astryxdesign/core': patch
---

[fix] Timestamp: the `system_*` and `unix_seconds` formats now read left to right on any page, so an ISO date such as `2026-03-21 14:51:00` keeps its date before its time on a right-to-left page. Each hover card value takes the direction of its own format: text the locale writes takes the locale's direction, and an ISO or Unix-seconds value reads left to right. A caller's `dir` on the timestamp still wins, and alignment follows the page.

@cixzhang
