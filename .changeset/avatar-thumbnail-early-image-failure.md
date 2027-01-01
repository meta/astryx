---
'@astryxdesign/core': patch
---

[fix] `Avatar` and `Thumbnail`: on a server-rendered page, an image that fails before React starts now gives way to its fallback (the `fallbackSrc` photo, initials, icon or placeholder), as an image that fails later does. It stayed a broken image before.

@muga-k
