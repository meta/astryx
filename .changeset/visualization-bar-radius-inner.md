---
'@astryxdesign/cli': patch
---

[docs] The `visualization` docs round bars with `--radius-inner` (6px in Neutral, 4px in the base theme, before the cap) instead of `--radius-element`, under the same corner limit. The themed Recharts example measures `--radius-inner`, and its hover band takes the same corners. Tick labels, legend labels and tooltip text use the supporting text size, as Astryx Charts does, and tooltip values are semibold in the secondary text color.
@marie-lucas
