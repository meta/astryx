---
'@astryxdesign/core': patch
---

[fix] On a touch screen, a tap on a disabled Link, clickable Token or list row (`Item`) with an action beside a small Button no longer presses the Button. A disabled Link, clickable Token or list row with an action (`onClick`, `href` or a delegated control) now takes the pointer like other disabled controls: a click or tap on it runs nothing, including the app's own pointer and mouse handlers, and no longer reaches what is under or around it, so inside a clickable card, list row or table row it no longer runs that card's or row's action. A disabled row with no action is still part of the card or row around it. An enabled control an app puts inside a disabled list row, or at the end of a disabled Token, now takes a click or tap and runs its own action; before, the click went to whatever was under the disabled control. It already worked from the keyboard. A disabled clickable Token shows no hover or press. A disabled Link's `tooltip` now opens on hover and tap.

@cixzhang
