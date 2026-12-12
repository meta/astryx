---
'@astryxdesign/cli': patch
---

[feat] `astryx upgrade` runs the rewrite of `isFullBleed` on `TabList` to `edge="bleed"` again in the release that removes `isFullBleed`, so an app that upgrades from 0.7.23 or later gets it too. Where it cannot prove the result, its `TODO(astryx upgrade)` comment says that TabList no longer accepts `isFullBleed`, and it replaces the comment an earlier run left, which said the prop still works.
@imdreamrunner
