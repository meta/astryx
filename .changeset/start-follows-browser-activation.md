---
'@astryxdesign/core': patch
---

[fix] A spring that starts from rest, such as a Switch thumb turning back, now starts on screen where the element stands when the browser shows its first frame late, for example while a slow raster holds that frame. Before, it skipped ahead by the wait. In Chromium the motion keeps the start the browser gives it, and the page reads it from the frame that commits it until the browser tells that start.
@cixzhang
