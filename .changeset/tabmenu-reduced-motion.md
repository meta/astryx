---
'@astryxdesign/core': patch
---

[fix] TabMenu: when the person asks for reduced motion, the trigger's label color, its hover fill and an option's hover fill now change at once. Before, they faded over the fast duration. The selected indicator keeps its cross-fade, now never longer than 200 ms, as Tab's does. Without reduced motion, nothing changes.

@cixzhang
