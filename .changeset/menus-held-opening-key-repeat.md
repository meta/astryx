---
'@astryxdesign/core': patch
---

[fix] TabMenu, TopNavMenu, the BreadcrumbItem menu and NavHeadingMenu ignore an auto-repeated Enter or Space on an item that runs an action, picks an option or follows a link, as DropdownMenu and ContextMenu items do. Holding the key that opened the menu no longer activates such a first item.

@dante01yoon
