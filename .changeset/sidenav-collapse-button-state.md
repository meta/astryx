---
'@astryxdesign/core': patch
---

[fix] SideNavCollapseButton follows an uncontrolled SideNav it reaches through `handleRef`: after a toggle its name and chevron show the new state. It also reports the rail state with `aria-expanded`, and when it reads the enclosing SideNav or a `handleRef` it names the rail with `aria-controls`.

@cixzhang
