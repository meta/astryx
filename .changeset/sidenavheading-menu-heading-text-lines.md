---
'@astryxdesign/core': patch
---

[fix] `SideNavHeading`: in the links-plus-menu configuration, the open menu's heading button repeats the superheading, heading and subheading as text, not as links. A link inside a button is invalid HTML, and screen readers and keyboards could reach links that the button swallowed. With the shipped themes nothing changes at rest, except in forced colors, where the repeated lines take the button text color instead of the link color. In an app whose theme colors the `link` target, the repeated superheading and subheading lines are no longer links, so they take the secondary text color instead of that link color; the heading line keeps its color.

@cixzhang
