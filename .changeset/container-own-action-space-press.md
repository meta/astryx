---
'@astryxdesign/core': patch
---

[fix] ClickableCard, SelectableCard, Item and Token: a held Space key on a ClickableCard's or Token's own button, an `onClick` Item's action button outside a menu, or a SelectableCard's checkbox or radio, except a checked radio card that clears, now paints its press on the whole card, row or token until the key comes up, as a mouse press does. A control inside it, an Item row's delegated control included, still paints only itself, and a checked radio card that clears on Space acts at key down and paints nothing. A row inside a menu, such as a DropdownMenu or ContextMenu bottom-sheet row, keeps the menu's own highlight.

@cixzhang
