---
'@astryxdesign/core': patch
---

[fix] Selector's list, opened over its selected option, now stays on screen after a page scroll: the layer places it at the viewport gutter in Chrome 144 and later (Chrome 134 to 143 can leave it cut off until it reopens). Unlike other anchored layers, it does not follow a trigger that scrolls fully out of view, and it does not flip to the other side: it slides inside the room the viewport leaves. `useSelectedItemOffset` is unchanged.

@cixzhang
