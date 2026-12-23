---
'@astryxdesign/core': patch
---

[fix] Selector: on a phone with the software keyboard up and the page panned, an open list now starts in the part of the page you can see, both when it opens and when the page pans while it is open. Before, it could sit above the visible area, off-screen until the keyboard closed. A list taller than the room above the keyboard can still run under it.

@bezabyte
