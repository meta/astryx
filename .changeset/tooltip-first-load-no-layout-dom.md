---
'@astryxdesign/core': patch
---

[fix] Tooltip: the first hover or keyboard focus on a tooltip's trigger no longer throws in a DOM without layout, such as the jsdom that an app's unit tests run in. Since tooltips load their layer at the first intent, that first interaction called `document.elementFromPoint`, which jsdom does not have, and a window with no animation frames lacked `requestAnimationFrame` too. The trigger now skips both where they are missing.

@cixzhang
