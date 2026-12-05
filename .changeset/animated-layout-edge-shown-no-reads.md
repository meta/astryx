---
'@astryxdesign/core': patch
---

[perf] In AppShell, a SideNav rail toggled again while it moves no longer reads layout to find the width it shows: its edge reveal now computes that edge from the content's glide, where it read the rail's and the content's boxes each time it was asked.

@vjeux
