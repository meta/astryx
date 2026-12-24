---
'@astryxdesign/core': patch
---

[fix] ToggleButton takes its container's size, as Button does: a toggle uses its own `size`, then its ToggleButtonGroup's, then the nearest size provider's (such as a Toolbar's or ButtonGroup's), then `md`. A toggle with no size of its own or from its group now uses its container's size instead of `md`, so a toggle in a `size="sm"` toolbar or button group is now small. Set `size="md"` on the toggle or its group to keep the old size.

@azure-553
