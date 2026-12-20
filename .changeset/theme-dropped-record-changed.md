---
'@astryxdesign/cli': patch
---

[fix] When `theme use` or `theme add` leaves out an added theme whose folder or package is gone, the receipt now reports `changed: true`, so `theme use` no longer prints "nothing changed" after rewriting the app theme module without that theme. The `theme use` line for a change now reads "<slug> is the app's default theme" instead of "is now", since the default may not have moved.

@dante01yoon
