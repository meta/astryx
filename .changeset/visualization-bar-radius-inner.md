---
'@astryxdesign/cli': patch
---

[docs] The `visualization` docs round bars with `--radius-inner` (6px in Neutral, 4px in the base theme, before the cap) instead of `--radius-element`, under the same corner limit. The themed Recharts example measures `--radius-inner`, and its hover band takes the same corners.
@marie-lucas
