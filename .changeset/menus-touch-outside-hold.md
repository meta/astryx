---
'@astryxdesign/core': patch
---

[fix] TabMenu, a BreadcrumbItem menu, TopNavMenu, and the TopNav and SideNav heading menus: on a touch screen, a finger's or a pen's tap outside the open menu closes it at its lift and no longer also presses the button, link or other control beneath it, as DropdownMenu already does. A pan outside still scrolls the page, and a mouse click outside works as before. ContextMenu is not covered yet.

@cixzhang
