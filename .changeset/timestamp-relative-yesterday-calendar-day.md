---
'@astryxdesign/core': patch
---

[fix] `Timestamp` with `format="relative"` counts past days in local calendar days once an instant is at least 24 hours old (up to 29 days), so "yesterday" means the previous calendar day: an instant two calendar days back reads "2 days ago" even when it is less than 48 hours old, and on a 25-hour day an instant over 24 hours old from earlier the same day reads "24 hours ago". Instants under 24 hours old still read in hours. The compact form is unchanged.

@lumpen-mya
