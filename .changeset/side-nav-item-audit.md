---
'@astryxdesign/core': patch
---

[fix] SideNavItem: in a collapsed rail, an item with children now runs your `onMouseEnter` and `onMouseLeave` handlers on its icon button, beside the hover that opens its flyout. The `collapsible` docs now say that an item with children is collapsible unless `collapsible` is `false`, and that in an expanded rail with `href` or `onClick` a separate chevron button expands and collapses the children while the label navigates or runs `onClick`.

@cixzhang
