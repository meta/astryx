---
'@astryxdesign/core': patch
---

[fix] SideNavItem: a disabled parent's children stay reachable. `isDisabled` disables only the item's own link or action. The expand toggle of a disabled split row, and a disabled parent's flyout trigger in a collapsed rail, now take a mouse click as they already took Enter and Space. A disabled parent with no link or action of its own (a whole-row parent) now expands by click, Enter and Space, and screen readers no longer announce it as unavailable.

@cixzhang
