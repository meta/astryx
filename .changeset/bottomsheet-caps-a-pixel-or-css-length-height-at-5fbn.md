---
'@astryxdesign/core': patch
---

[fix] BottomSheet caps a pixel or CSS-length `height`, and a standalone sheet's percentage `height`, at 92% of the viewport, the `tall` ceiling, so a sheet taller than the viewport no longer runs off the top and keeps its grab bar on screen. A sheet sized between 92% and 100% of the viewport now opens at 92%; size it through `style` to keep the old height. (#14761)
@imdreamrunner
