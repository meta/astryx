---
'@astryxdesign/cli': patch
---

[fix] `astryx theme build` no longer makes the built module import a package base theme that has no icons when the theme sets `icons` of its own, nor for `componentIcons` when the base has none. The app then loads only the theme's own.

@cixzhang
