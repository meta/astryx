---
'@astryxdesign/cli': patch
---

[chore] Internal: the CLI's bundled theme files are built when the package is packed instead of being kept in the repository, and they now sit under `assets/templates/__generated__/themes/` inside the package. Their contents are unchanged, and `astryx theme list`, `theme add` and `theme eject` behave as before. Nothing imports these files from outside the CLI.

@cixzhang
