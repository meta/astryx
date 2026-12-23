---
'@astryxdesign/core': patch
---

[fix] Selector's list, opened over its selected option, now stays on screen after a vertical page scroll: the layer holds it at the viewport's top or bottom gutter in Chrome 144 and later (Chrome 134 to 143 can leave it cut off until it reopens). Unlike other anchored layers, it does not follow a trigger that scrolls fully out of view above or below, and it does not flip to the other side: it slides up or down inside the room the viewport leaves. Sideways it follows its trigger, as other anchored layers do. `useSelectedItemOffset` is unchanged.

@cixzhang
