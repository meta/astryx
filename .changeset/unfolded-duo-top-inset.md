---
'@astryxdesign/core': patch
---

[fix] On an unfolded iPhone Duo in Safari, the AppShell header, the sidenav-only phone top bar, a fullscreen Dialog, an anchored layer's top gutter and the toast viewport no longer clear Safari's compact top bar twice. In that state Safari reports a top safe-area inset although the page already starts below its bar, and Core no longer adds it there. Other devices, the folded Duo, and a page with Safari's full bar keep their top inset. No action is needed.

@cixzhang
