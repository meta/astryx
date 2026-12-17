---
'@astryxdesign/core': patch
'@astryxdesign/theme-neutral': patch
'@astryxdesign/cli': patch
---

[feat] In Neutral, Calendar dates in a selected range and active date presets use semibold instead of regular text. Enabled dates outside the selection use secondary instead of primary text at rest; disabled dates keep their previous treatment. With a hover-capable primary pointer, enabled dates outside the selection and enabled presets use semibold primary text on hover. Neutral reserves room for the heavier preset labels so the chips do not move on hover or selection. The Calendar band and endpoint circles keep their colors.

To retain the old look, use a custom theme based on the previous Neutral styles for Calendar days and date presets.

@rubyycheung
