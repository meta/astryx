---
'@astryxdesign/cli': patch
---

[fix] `astryx experimental export` keeps room for a recharts legend with recharts 3.11.3, which reads the legend's size in a way the export's chart document did not answer. `astryx experimental export` is tested with recharts 3.11.3. The dashboard-cohort-funnel and dashboard-progress templates' chart tooltips no longer outline the hovered bar.

@cixzhang
