---
'@astryxdesign/core': patch
---

[fix] DateInput and DateTimeInput reject a year-first date that does not exist, such as `2026/04/31` or `2026 02 30`, as a date that does not exist. They no longer save it as a date in the next month.

@dante01yoon
