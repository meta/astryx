---
'@astryxdesign/core': patch
---

[fix] A clickable Step in a horizontal Stepper with separated indicators now shows the press under a finger, as the other Stepper layouts do. Before, a touch press on it painted nothing, because its button was not part of the shared press feedback. In forced colors, a completed step's check now shows on its disc whatever palette the system uses. Before, when the page's color mode and the system palette differed, the check took the same color as the disc (1:1 on a light page under a dark palette, 1.4:1 on a dark page under a light palette). Nothing changes outside forced colors and touch presses.

@cixzhang
