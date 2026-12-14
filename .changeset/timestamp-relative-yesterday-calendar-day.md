---
'@astryxdesign/core': patch
---

[fix] `Timestamp` with `format="relative"` says "yesterday" only for an instant on the previous calendar day. An instant two calendar days back that is less than 48 hours old now reads "2 days ago" instead of "yesterday".

@lumpen-mya
