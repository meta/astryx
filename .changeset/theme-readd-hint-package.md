---
'@astryxdesign/cli': patch
---

[fix] When a theme command drops an added package theme whose package is gone, the "Restore it, then run `theme add <slug>`" note now adds `--package <package>` if another theme, such as a local one, has the same slug, so the command re-adds the theme that was removed.

@dante01yoon
