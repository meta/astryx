---
'@astryxdesign/cli': patch
---

[fix] `astryx experimental export` keeps room for a recharts legend with recharts 3.11.3, which reads the legend's size in a way the export's chart document did not answer. The CLI's recharts range is now `^3.11.3`.

@cixzhang
