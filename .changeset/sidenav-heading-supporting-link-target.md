---
'@astryxdesign/core': patch
---

[fix] SideNavHeading: in the expanded rail, the suite link (`superheadingHref`) above a heading with a menu takes the pointer across a larger area through a hit layer that grows upward from the link, so it no longer covers the heading link or the menu button below it. The link, its focus ring and the layout do not change. In the butter and stone themes the area stays under 24 px.

@JatinAggarwal04
@cixzhang
