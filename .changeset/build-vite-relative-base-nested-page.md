---
'@astryxdesign/build': patch
---

[fix] With a relative Vite `base` (`'./'` or `''`), a page in a nested folder now links the shared StyleX stylesheet by a path from its own folder, so its StyleX styles load.

@cixzhang
