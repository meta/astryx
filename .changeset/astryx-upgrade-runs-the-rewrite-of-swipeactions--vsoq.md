---
'@astryxdesign/cli': patch
---

[feat] `astryx upgrade` runs the rewrite of `swipeActions` and `swipeBehavior` on `Item` and `ListItem` to `swipe={createSwipe(…)}` again in the release that removes those props, so an app that upgrades from 0.7.17 or later gets it too. The rewrite is unchanged. One TODO differs: on a row that sets `swipe` the upgrade cannot prove is always set, the old props stay, and the TODO now says Core no longer reads them and asks to move their actions into the value `swipe` falls back to. It replaces the 0.7.17 TODO on that row.
@imdreamrunner
