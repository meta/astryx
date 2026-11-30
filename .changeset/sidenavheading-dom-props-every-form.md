---
'@astryxdesign/core': patch
---

[fix] `SideNavHeading` passes its other DOM, data, ARIA and event props to the heading's root in every form. Before, the menu configurations and the collapsed link and menu-button forms dropped them. A caller's event handler runs after the menu's own and cannot replace it, and the component's own accessible name stays.

@cixzhang
