---
'@astryxdesign/core': patch
'@astryxdesign/theme-neutral': patch
'@astryxdesign/cli': patch
---

[feat] Neutral Calendar ranges and active date presets use semibold instead of regular text. Unselected calendar dates use secondary text. An enabled date or preset uses semibold primary text on hover, and the preset chips keep their width. The calendar band and endpoint circles keep their colors.

To retain the old text treatment, use a custom theme with the previous Neutral `calendar-day` and `date-range-input-preset` styles and no fine-pointer overrides on those targets.

@rubyycheung
