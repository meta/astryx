---
'@astryxdesign/core': patch
---

[fix] `DateInput` and `DateTimeInput` bottom sheets now open on the value's month on every open, with its day selected, or on today's month without a value. A value in a month outside `min` and `max` opens on the nearest bound's month with no day selected; a value in the bound's own month opens on that month. Before, a value that arrived or changed after mount could leave the sheet on its mount-time month, and a reopen showed the month the person last browsed to.

@cr7yash
