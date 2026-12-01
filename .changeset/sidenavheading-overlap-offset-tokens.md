---
'@astryxdesign/core': patch
---

[fix] `SideNavHeading`'s menu panel in an expanded rail, which covers the heading, takes its offsets from the spacing tokens of the panel's padding and its heading's margin instead of fixed pixels. At the browser's 16 px default text size in the default theme, nothing moves. With a larger browser text size, or a theme that changes `--spacing-1` (Matcha and Y2K use `0.375rem`), the panel's heading now lines up with the heading in the rail, where it used to sit 4 to 8 px off.

@cixzhang
