---
'@astryxdesign/core': patch
---

[fix] SideNavHeading: in the expanded rail, the suite link (`superheadingHref`) above a heading with a menu takes a 24 px target (WCAG 2.2 SC 2.5.8) that reaches the pointer across its whole box, in every shipped theme. The line does not move, and the link's focus ring is drawn inside its box.

@JatinAggarwal04
