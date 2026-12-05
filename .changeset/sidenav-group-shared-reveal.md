---
'@astryxdesign/core': patch
---

[fix] SideNav: opening or closing a nested group no longer lays out every row below it on every frame. The group now plays the shared reveal: the rows below move to their new place in one layout and glide there, and the group's rows slide in or out from its edge. Under Reduce Motion with a touch screen, the group now cross-fades.

@cixzhang
