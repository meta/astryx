---
'@astryxdesign/core': patch
---

[perf] A SideNav rail toggled again while its motion runs starts from what it shows without reading layout for it: the running edge reveal now computes its edge from the glide its clip rides, where it read two boxes and a computed style each time it was asked.

@vjeux
