---
'@astryxdesign/core': patch
---

[fix] A highlighted `CommentPin` shows where keyboard focus is in forced colors, whatever palette the system uses. Before, its focus outline kept the theme's focus color: on a light page under a dark high-contrast palette it was dark gray on a black canvas (1.2:1), and on a dark page under a light palette light gray on white (1.1:1). It now takes the `Highlight` system color, the color the browser gives an unhighlighted pin's focus outline in forced colors. Nothing changes outside forced colors.

@cixzhang
