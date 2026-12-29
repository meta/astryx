---
'@astryxdesign/core': patch
---

[fix] A nested `Theme` with a built theme now renders in its own `mode` when the app's CSS build lowers `light-dark()` in the theme's stylesheet, as Vite does at its default CSS target. It kept the page's mode before: a dark `Theme` inside a light page drew light Buttons and Popovers. A theme stylesheet that uses `light-dark()` now also declares each Theme wrapper's color scheme, so the build sets its own switches there; rebuild a built theme to get it. A toast shown from a `system` Theme whose theme uses `light-dark()`, inside a root `Theme` that forces a mode, now follows the reader's preference, as that `system` Theme does, instead of the outer Theme's mode.

@cixzhang
