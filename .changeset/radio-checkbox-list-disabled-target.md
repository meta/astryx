---
'@astryxdesign/core': patch
---

[fix] `RadioList`'s `radio-list` and `CheckboxList`'s `checkbox-list` theme targets now reflect a disabled list as `data-disabled="disabled"`, so a theme can style a disabled list's group element. No shipped theme styles it, so nothing changes on screen.

@cixzhang
