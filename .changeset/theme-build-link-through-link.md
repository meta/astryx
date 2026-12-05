---
'@astryxdesign/cli': patch
---

[fix] `themeBuild(file, options, {cwd})` names a linked theme file that does not load by its path from the working folder when `cwd` goes through a symbolic link, for example `/tmp/app` on macOS. Before, the message and the suggested `theme build` command named the file by a path like `../../private/tmp/app/real/l.mjs`, worked out from the linked folder, which does not lead to the file from the real one.

@dante01yoon
