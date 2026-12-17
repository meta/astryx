---
'@astryxdesign/theme-neutral': patch
'@astryxdesign/cli': patch
---

[feat] Neutral draws a softer resting edge on fields that their own icon identifies: Selector, MultiSelector, ComplexSelector, DateInput, DateRangeInput, DateTimeInput and TimeInput use `#D4D4D4` in light mode and `#525252` in dark mode. Text fields, checkboxes and radios keep the shared `#848484` / `#777777` edge. To keep the earlier look, extend `neutralTheme` and set `--color-border-control` to `light-dark(#848484, #777777)` on those seven component targets.
@rubyycheung
