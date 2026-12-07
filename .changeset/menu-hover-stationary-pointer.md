---
'@astryxdesign/core': patch
---

[fix] Menus that open on hover (SideNavHeading, TopNavHeading, TopNavMenu, TopNavMegaMenu, DropdownMenuSubMenu and a collapsed SideNavItem) stay closed when a layout change moves the trigger under a mouse that has not moved. The first move over the trigger opens the menu as a hover does. A pen or a finger is unchanged. In a same-origin iframe or a Picture-in-Picture window, DropdownMenuSubMenu and a collapsed SideNavItem keep the menu closed from their second hover on.

@rheatkhs
