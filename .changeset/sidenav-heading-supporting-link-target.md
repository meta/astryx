---
'@astryxdesign/core': patch
---

[fix] SideNavHeading: in the expanded rail, the suite link (`superheadingHref`) above a heading with a menu takes the pointer across a 24 px area (WCAG 2.2 SC 2.5.8) through a hit layer centred on the link. The link, its focus ring and the layout do not change.

@JatinAggarwal04
