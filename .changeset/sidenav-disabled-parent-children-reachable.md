---
'@astryxdesign/core': patch
---

[fix] SideNavItem: a disabled parent's children stay reachable. `isDisabled` disables only the item's own link or action. The expand toggle of a disabled split row, and a disabled parent's flyout trigger in a collapsed rail, now take a mouse click as they already took Enter and Space. A disabled parent with no link or action of its own (a whole-row parent) now expands by click, Enter and Space, and screen readers no longer announce it as unavailable. Before, a disabled whole-row parent was announced as unavailable and stayed shut, so its enabled children could not be reached by any input. This serves WCAG 2.2 success criterion 2.1.1 Keyboard and `spec:AST-085` FR9 (a disabled parent's expand control stays enabled).

@cixzhang
