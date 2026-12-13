---
'@astryxdesign/core': patch
---

[fix] `SelectableCardGroup`'s `selectable-card-group` theme target now reflects a disabled group as `data-disabled="disabled"`, so a theme can style a disabled group's layout element. No shipped theme styles it, so nothing changes on screen.

@cixzhang
