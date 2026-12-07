---
'@astryxdesign/cli': patch
---

[fix] `doctor({cwd})` no longer gives a false `button-actions` warning for a workspace member that the app imports by its package name when `cwd` goes through a symbolic link, for example `/tmp/app` on macOS. Before, the check compared the member's real folder with the linked project folder, read the member as an installed package, and judged buttons that the app gives an action to.

@dante01yoon
