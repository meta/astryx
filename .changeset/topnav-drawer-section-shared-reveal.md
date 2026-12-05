---
'@astryxdesign/core': patch
---

[fix] TopNavMenu, TopNavMegaMenu: expanding or collapsing a menu's section in the mobile drawer no longer lays out every row below it on every frame. The section now plays the shared reveal: the rows below move to their new place in one layout and glide there, and the section's items slide in or out from its edge. Under Reduce Motion with a touch screen, the section now cross-fades.

@cixzhang
