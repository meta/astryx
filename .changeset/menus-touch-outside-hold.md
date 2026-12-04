---
'@astryxdesign/core': patch
---

[fix] TabMenu, a BreadcrumbItem menu, TopNavMenu, and the TopNav and SideNav heading menus: on a touch screen, a finger's or a pen's tap outside the open menu, its trigger and any closed shadow root that holds it closes the menu at its lift, and a button, link or other control beneath it in the menu's document, outside such a shadow root, that acts on a click no longer gets the tap, as with DropdownMenu's touch presentation. A control that acts on the touch itself, such as a range input or a select, still can. A pan outside still scrolls the page, and a mouse click outside works as before. ContextMenu is not covered yet.

@cixzhang
