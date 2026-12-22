---
'@astryxdesign/core': patch
---

[fix] DateInput and DateTimeInput reject a numeric date that does not exist when it is written as a four-digit year from 1000, a month and a day, separated by spaces, `-`, `/`, `.` or `,`, such as `2026/04/31` or `2026 02 30`. They no longer save it as a date in the next month.

@dante01yoon
