---
'@astryxdesign/core': patch
---

[fix] ArrowDown on a navigation menu's button now opens the menu and moves focus to its first enabled item, as Enter does: SideNavHeading (expanded and collapsed), TopNavHeading and TopNavMenu. Escape closes it and returns focus to the button. A caller's own `onKeyDown` still runs. TabMenu is unchanged, because ArrowDown already moves between its tabs.

@bezabyte
