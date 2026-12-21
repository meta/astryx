---
'@astryxdesign/core': patch
---

[fix] Timestamp's relative formats read an instant 360 to 364 days away as 11 months, not 12 months. Twelve 30-day months end before the 365-day year tier starts.

@dante01yoon
