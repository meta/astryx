---
'@astryxdesign/core': patch
---

[fix] On a touch screen, a tap on a disabled Link, list row (`Item`) or clickable Token beside a small Button no longer presses the Button. A disabled Link, list row or clickable Token now takes the pointer like other disabled controls: a click or tap on it does nothing and no longer reaches what is under or around it, so inside a clickable card, list row or table row it no longer runs that row's action. A disabled clickable Token shows no hover or press. A disabled Link's `tooltip` now opens on hover and tap.

@cixzhang
