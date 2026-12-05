---
'@astryxdesign/core': patch
---

[fix] A bottom `ToastViewport` keeps its 34 px home-indicator floor only on iOS and iPadOS, where Safari reports no safe-area inset unless the page opts in. On other touch devices, such as Android phones and touch laptops, a bottom toast now sits 16 px above the edge (plus any reported inset), as it does with a mouse.

@cixzhang
