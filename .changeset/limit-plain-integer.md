---
'@astryxdesign/cli': patch
---

[fix] `--limit` takes a plain decimal integer, so `0x10` and `1e3` are refused instead of reading as 16 and 1000

@r1shabhsharma05
