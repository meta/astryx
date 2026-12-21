---
'@astryxdesign/core': patch
---

[fix] ClickableCard, SelectableCard, Item and Token: a held Space key on a ClickableCard's or Token's own button, an `onClick` Item's action button, or a SelectableCard's checkbox or radio now paints its press on the whole card, row or token until the key comes up, as a mouse press does. A control inside it, an Item row's delegated control included, still paints only itself, and a checked radio card that clears on Space acts at key down and paints nothing.

@cixzhang
