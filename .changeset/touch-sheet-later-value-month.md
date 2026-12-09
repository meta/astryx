---
'@astryxdesign/core': patch
---

[fix] `DateInput` and `DateTimeInput` bottom sheets now open on the value's month on every open, or on today's month without a value, clamped into `min` and `max`: an out-of-range value opens on the nearest bound's month with no day selected. Before, a value that arrived or changed after mount could leave the sheet on its mount-time month, and a reopen showed the month the person last browsed to.

@cr7yash
