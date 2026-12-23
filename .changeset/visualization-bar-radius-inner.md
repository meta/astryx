---
'@astryxdesign/cli': patch
---

[docs] The `visualization` docs round bars with `--radius-inner` (6px in Neutral, 4px in the base theme, before the cap) instead of `--radius-element`, under the same corner limit, which now caps a stacked bar's corner by its top segment; the Vega-Lite stacked recipe changes to match. The themed Recharts example measures `--radius-inner`, and its hover band takes the same corners. Tick labels, legend labels, reference line labels, and tooltip series labels and values use the supporting text size. Tooltip titles keep the body size, and tooltip values are semibold in the secondary text color.
@marie-lucas
