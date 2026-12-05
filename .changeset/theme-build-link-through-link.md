---
'@astryxdesign/cli': patch
---

[fix] `themeBuild(file, options, {cwd})` names a linked theme file that does not load by its path from the working folder when `cwd` goes through a symbolic link, for example `/tmp/app` on macOS. Before, the message and the suggested `theme build` command could name the file by a path that does not lead to it, for example `../../private/tmp/app/real/l.mjs` from any folder under the macOS temp folder; a working folder linked to a sibling folder, with no other link above them, already got a working path. On Windows the paths are named from the working folder as given, as before.

@dante01yoon
