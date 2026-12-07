---
'@astryxdesign/core': patch
---

[fix] A clickable Step in a horizontal Stepper with separated indicators now shows the press on devices whose main pointer is touch, as the other Stepper layouts do. Before, a finger press on it painted nothing, because its button was not part of the shared press feedback. In forced colors, a completed step's check now shows on its disc under both light and dark system palettes. Before, when the page's color mode and the system palette differed, the check took the same color as the disc (1:1 on a light page under a dark palette, 1.4:1 on a dark page under a light palette). Nothing else changes: only forced colors and presses on devices whose main pointer is touch are affected.

@cixzhang
