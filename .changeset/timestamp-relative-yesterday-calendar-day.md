---
'@astryxdesign/core': patch
---

[fix] `Timestamp` with `format="relative"` counts past days in local calendar days, so "yesterday" means the previous calendar day. An instant two calendar days back that is less than 48 hours old now reads "2 days ago" instead of "yesterday", two instants on the same day always read the same, and an instant over 24 hours old from earlier the same day (on a 25-hour day) reads "24 hours ago". The compact form is unchanged.

@lumpen-mya
