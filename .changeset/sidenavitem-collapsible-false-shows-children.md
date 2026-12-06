---
'@astryxdesign/core': patch
---

[fix] A SideNavItem whose group was collapsed before `collapsible` became `false` shows its children again: `collapsible={false}` always shows the group, as it does for an item that was never collapsed.

@cixzhang
