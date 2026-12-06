---
'@astryxdesign/core': patch
---

[fix] SideNavHeading: in the expanded rail, the suite link (`superheadingHref`) above a heading with a menu takes the pointer across a taller area through a hit layer that grows upward from the link, toward the rail's edge. The link, its focus ring and the layout do not change. The area is 21.75 to 23.75 px tall in the neutral, chocolate, butter, stone and gothic themes; in butter, stone and gothic the link still misses the spacing WCAG 2.2 2.5.8 allows.

@JatinAggarwal04
@cixzhang
