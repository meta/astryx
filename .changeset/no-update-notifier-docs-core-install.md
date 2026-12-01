---
'@astryxdesign/cli': patch
---

[docs] The update docs (`global/updates`, "Turn it off") and the CI page no longer say that `NO_UPDATE_NOTIFIER` stops all registry traffic. It turns off the update check and the notice; only `CI` also stops a global install's one-time background download of its own Core, which never runs on Windows.

@cixzhang
