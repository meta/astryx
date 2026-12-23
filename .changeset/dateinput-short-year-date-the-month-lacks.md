---
'@astryxdesign/core': patch
---

[fix] `DateInput`, `DateTimeInput` and `parseDateInput`: a typed date that the month lacks is rejected when it has a two-digit year, such as `2/30/26`, or a month name with a period or a weekday, such as `Feb. 30, 2026`. Enter or blur committed a date in the next month (March 2, 2026 for both), because native `Date` moves the day. The fields now keep the text and show their "date does not exist" message, and `parseDateInput` returns `null`. Text with a time or a time zone reads as before.

@xkjr
