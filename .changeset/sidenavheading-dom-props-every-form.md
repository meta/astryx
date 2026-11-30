---
'@astryxdesign/core': patch
---

[fix] `SideNavHeading` passes its other DOM, data, ARIA and event props to the heading's root in the menu configurations and in the collapsed link and menu-button forms, which dropped them before. When the whole heading is a link beside end content, they still reach that link. A caller's event handler runs after the menu's own and cannot replace it; a caller's `onClick` also runs for a press on the chevron button. The component's own accessible name stays, and in the collapsed icon-only forms a caller's `role` and `aria-labelledby` are dropped.

@cixzhang
