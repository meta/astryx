---
'@astryxdesign/core': patch
---

[fix] `SideNavHeading`'s menu panel in an expanded rail, which covers the heading, takes its offsets from the spacing tokens of the panel's padding and its heading's margin instead of fixed pixels. At the default scale nothing moves. A theme that changes `--spacing-1` now keeps the panel's heading lined up with the heading in the rail.

@cixzhang
