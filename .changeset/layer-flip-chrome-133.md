---
'@astryxdesign/core': patch
---

[fix] In Chromium browsers before 135 (Chrome, Edge and others), opening a menu, popover, select list, tooltip or context menu that has to flip to fit on screen no longer crashes the tab, as it did in Chrome 133 for Android. Those browsers now get the layer's named fallback positions without the flips, so the layer slides or stays in place instead. Two cases can still sit partly off screen there: a Popover whose trigger is at the end edge of the screen, and a Tooltip whose trigger is in the top end corner. Chromium 135 and later, Firefox and Safari keep exactly the same placement as before.

@vjeux
@cixzhang
