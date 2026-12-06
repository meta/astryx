---
'@astryxdesign/core': patch
---

[fix] CommandPalette ends its waiting searches on unmount through a ref callback on its content instead of an Effect. Behavior is unchanged.

@cixzhang
