---
'@astryxdesign/cli': patch
---

[feat] `astryx upgrade` runs the rewrite of `isFullBleed` on `TabList` to `edge="bleed"` again in the release that removes `isFullBleed`, so an app that upgrades from 0.7.23 or later gets it too. The rewrite and its `TODO(astryx upgrade)` comments are unchanged.
@imdreamrunner
