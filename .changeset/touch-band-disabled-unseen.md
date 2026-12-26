---
'@astryxdesign/core': patch
---

[fix] On a touch screen, a tap on a disabled Link, list row (`Item`) or clickable Token beside a small Button no longer presses the Button. Disabled Link, Item and Token now take the pointer like other disabled controls: a click or tap on one does nothing and no longer passes through to what is under it, so inside a clickable card, list row or table row it no longer runs that row's action. A disabled Link's `tooltip` now opens on hover and tap.

@cixzhang
