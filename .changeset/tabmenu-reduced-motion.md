---
'@astryxdesign/core': patch
---

[fix] TabMenu: when the person asks for reduced motion, the trigger's label color, its hover fill and an option's hover fill now change at once. Before, they faded over the fast duration. The selected indicator now stays mounted and cross-fades when the selection moves to or from the menu: over the fast duration, and in 200 ms or less under reduced motion, where a part that appears or leaves keeps a short cross-fade. Before, it appeared and vanished at once. An unselected menu trigger now carries an unselected `tab-indicator` (no `data-selected`), as every Tab already does, so a theme that styles that target should key its paint on the `selected` state.

@cixzhang
