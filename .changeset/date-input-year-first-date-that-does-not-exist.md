---
'@astryxdesign/core': patch
---

[fix] DateInput and DateTimeInput reject a numeric date that starts with a four-digit year and does not exist, such as `2026/04/31` or `2026 02 30`, instead of saving it as a date in the next month.

@dante01yoon
