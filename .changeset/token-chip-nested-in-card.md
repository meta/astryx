---
'@astryxdesign/core': patch
---

[fix] A click on a clickable Token's icon or padding inside a ClickableCard, a clickable list row or a clickable table row now runs only the Token's action, as a click on its label already did; it no longer also runs the card's or row's action, and the card no longer shows a press for it.

@cixzhang
