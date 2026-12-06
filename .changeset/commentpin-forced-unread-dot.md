---
'@astryxdesign/core': patch
---

[fix] CommentPin's unread dot shows in forced colors whatever palette the system uses. Before, the dot kept the theme's secondary text color, so on a light page under a dark high-contrast palette it was dark gray on black (2.3:1), and on a dark page under a light palette it was light gray on white (2.7:1). The dot now takes the pin's forced button text color, as the count beside it does. Nothing changes outside forced colors.

@cixzhang
