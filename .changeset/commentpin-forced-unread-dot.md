---
'@astryxdesign/core': patch
---

[fix] CommentPin stays visible in forced colors whatever palette the system uses. Before, the unread dot kept the theme's secondary text color, and a highlighted pin's focus outline kept the theme's focus color: on a light page under a dark high-contrast palette the dot was dark gray on a black pin (2.3:1) and the outline dark gray on a black canvas (1.2:1); on a dark page under a light palette they were light gray on white (2.7:1 and 1.1:1). The dot now takes the pin's forced button text color, as the count beside it does, and a highlighted pin's focus outline takes the canvas text color. Nothing changes outside forced colors.

@cixzhang
