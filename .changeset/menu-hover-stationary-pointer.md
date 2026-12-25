---
'@astryxdesign/core': patch
---

[fix] Menus that open on hover (SideNavHeading, TopNavHeading, TopNavMenu, TopNavMegaMenu, DropdownMenuSubMenu and a collapsed SideNavItem) stay closed when a scroll or layout change puts the trigger under a mouse that has not moved. The first move over the trigger opens the menu as a hover does, the same as Tooltip. A pen that hovers is handled like a mouse. ArrowDown, Enter, a click and a touch open the menu as before.

@rheatkhs
