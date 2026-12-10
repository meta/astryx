---
'@astryxdesign/core': patch
---

[fix] BottomSheet caps a pixel or CSS-length `height` at 92% of the viewport, the `tall` ceiling, so a sheet taller than the viewport no longer runs off the top and keeps its grab bar on screen. (#14761)
@imdreamrunner
