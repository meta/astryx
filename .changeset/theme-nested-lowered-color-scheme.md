---
'@astryxdesign/core': patch
---

[fix] A nested `Theme` with a built theme now renders in its own `mode` when the app's CSS build lowers `light-dark()`, as Vite does at its default CSS target. It kept the page's mode before: a dark `Theme` inside a light page drew light Buttons and Popovers.

@cixzhang
