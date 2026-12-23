---
'@astryxdesign/core': patch
---

[fix] Timestamp's relative formats count months and years as calendar months, so an instant 360 to 364 days away reads "11 months", never "12 months", and June 25 seen on December 22 reads "5 months ago", not "6 months ago".
@dante01yoon
