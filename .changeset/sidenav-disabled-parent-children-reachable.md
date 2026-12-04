---
'@astryxdesign/core': patch
---

[fix] SideNavItem: a disabled parent's children stay reachable. `isDisabled` disables only the item's own link or action. A disabled parent's expand control (the toggle of a split row, a whole row with no link, or the flyout trigger in a collapsed rail) now takes a click, Enter and Space, and screen readers no longer hear it as unavailable.

@cixzhang
