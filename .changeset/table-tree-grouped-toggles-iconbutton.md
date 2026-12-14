---
'@astryxdesign/core': patch
---

[fix] Table: the tree and grouped-row expand toggles are IconButtons, so they hover, focus and press like other icon buttons, and with a coarse pointer they take its touch hit band. In the default theme rows and glyphs keep their size and place; a theme's `button` styles now reach these toggles.

@cixzhang
