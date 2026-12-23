---
'@astryxdesign/theme-neutral': patch
'@astryxdesign/cli': patch
---

[feat] In Neutral, enabled Calendar dates in a selected range, and a single selected date in a single-date Calendar or DateInput, use semibold instead of regular text. Enabled dates outside the selection use secondary instead of primary text at rest. With a hover-capable primary pointer, enabled non-endpoint dates use semibold primary text on hover. Enabled date presets gain text emphasis when selected or hovered without changing label width; hovered presets use primary text. Disabled controls, the Calendar band, and the endpoint circles keep their previous treatment.

To retain the old look, use a custom theme based on the previous Neutral styles for Calendar days and date presets.

@rubyycheung
