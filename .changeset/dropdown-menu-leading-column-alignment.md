---
'@astryxdesign/core': patch
---

[fix] In pointer menus, checkbox and radio rows use the 20px indicator at every menu size, in the space a 16px row icon takes, so labels after an icon or an indicator start on one edge, whatever else the menu holds. Icon rows keep their place. In `md` and `lg` menus the indicator is 20px instead of 24px. A checkbox or radio row that also has its own icon starts its label further in. Under a coarse pointer the indicator stays at the row's end.

@jiunshinn
