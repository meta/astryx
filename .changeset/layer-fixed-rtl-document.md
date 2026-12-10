---
'@astryxdesign/core': patch
---

[fix] A `useLayer` layer in fixed mode now opens at its `x` and `y` coordinates on a page whose document is right to left (`<html dir="rtl">`) and inside a vertical writing mode. Before, the browser drew it against the viewport's right edge on a right-to-left document, and away from its coordinates in a vertical writing mode. Insets that a caller sets on the layer still apply. Charts' and Lab's `ChartTooltip` and Lab's `RadialTooltip` use this mode.

@marie-lucas
