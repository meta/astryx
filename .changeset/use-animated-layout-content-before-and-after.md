---
'@astryxdesign/core': patch
---

[docs] `astryx hook useAnimatedLayout` says the content before and after a component whose size changes glides with it (was "the content after it"). Inside an absolutely positioned, fixed, stuck sticky or top-layer ancestor, only the content after it glides.

@vjeux
