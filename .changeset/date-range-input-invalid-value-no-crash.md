---
'@astryxdesign/core': patch
---

[fix] DateRangeInput, DateInput and DateTimeInput: a range `start` or `end`, `min` or `max` that is a date string naming no real day, such as `2026-02-30`, no longer throws during render or when a picker opens. DateRangeInput shows such a range as no range, the same as `null`, and every field reads such a bound as no bound, in every presentation and calendar. A missing or non-string end or bound keeps today's behavior.

@cixzhang
