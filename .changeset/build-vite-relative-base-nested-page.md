---
'@astryxdesign/build': patch
---

[fix] With a relative Vite `base` (`'./'` or `''`), the stylesheet link the plugin adds to a page in a nested folder now points to the shared StyleX stylesheet by a path from that page's folder, instead of resolving inside the nested folder.

@cixzhang
