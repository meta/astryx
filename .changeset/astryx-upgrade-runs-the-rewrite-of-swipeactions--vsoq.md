---
'@astryxdesign/cli': patch
---

[feat] `astryx upgrade` runs the rewrite of `swipeActions` and `swipeBehavior` on `Item` and `ListItem` to `swipe={createSwipe(…)}` again in the release that removes those props, so an app that upgrades from 0.7.17 or later gets it too. The rewrite and its TODO comments are unchanged.
@imdreamrunner
