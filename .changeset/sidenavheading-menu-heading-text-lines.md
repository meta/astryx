---
'@astryxdesign/core': patch
---

[fix] `SideNavHeading`: in the links-plus-menu configuration, the open menu's heading button repeats the superheading, heading and subheading as text, not as links. A link inside a button is invalid HTML, and screen readers and keyboards could reach links that the button swallowed.

@cixzhang
