---
'@astryxdesign/core': patch
---

[fix] `useTreeFocus`: arrow keys no longer jump to the first or last row when the item selector is scoped to the container. Focus moves to the adjacent row and stops at the ends. When focus moves to a control in a row, the row takes the tab stop if roving tabindex is enabled. This restores the Treegrid row-focus behavior without requiring caller changes.

Contributed by:

@cixzhang
