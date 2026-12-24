---
'@astryxdesign/core': patch
---

[fix] On Chrome 133 for Android, opening a menu, popover, select list, tooltip or context menu that has to flip to fit on screen no longer crashes the tab. Chrome 133 and 134 now get the layer's named fallback positions without the flips, so the layer slides or stays in place instead. Two cases can still sit partly off screen there: a Popover whose trigger is at the end edge of the screen, and a Tooltip whose trigger is in the top end corner. Other browsers keep exactly the same placement as before.

@vjeux
@cixzhang
