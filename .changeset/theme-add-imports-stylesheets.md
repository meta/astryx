---
'@astryxdesign/cli': patch
'@astryxdesign/core': patch
'@astryxdesign/theme-butter': patch
'@astryxdesign/theme-chocolate': patch
'@astryxdesign/theme-gothic': patch
'@astryxdesign/theme-matcha': patch
'@astryxdesign/theme-neutral': patch
'@astryxdesign/theme-stone': patch
'@astryxdesign/theme-y2k': patch
---

[fix] Theme docs: the theme READMEs, Core's Quick Start and `astryx docs use-a-theme` now say that the module `astryx theme add` generates already imports the theme's `theme.css` and `fonts.css`. Import them in your own stylesheet only when you wire the theme by hand, or when your toolchain cannot import CSS from a JavaScript module. An app that did both registered each font face twice.

@cixzhang
