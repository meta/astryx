---
'@astryxdesign/cli': patch
---

[fix] `astryx theme build` no longer makes the built module import a package base theme that has no icons when the theme sets `icons` of its own. The app then loads only the theme's own icons.

@cixzhang
