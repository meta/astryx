---
'@astryxdesign/core': patch
---

[fix] A spring that starts from rest, such as a Switch thumb turning back, now starts on screen where the element stands when the browser shows its first frame more than 34 ms after the call, for example while a slow raster holds that frame. Before, it skipped ahead by the wait. A sooner first frame keeps the call's own clock, as before.
@cixzhang
