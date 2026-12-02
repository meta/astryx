---
'@astryxdesign/core': patch
---

[fix] Coarse-pointer touch hit areas now clamp at the nearest scroll or clip container's content edge on each axis, so a control's hit band no longer adds scrollable overflow to fitting `ScrollableArea` viewports or touch sheets.

@jiunshinn
