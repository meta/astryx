---
'@astryxdesign/core': patch
---

[fix] An overlay's position marker after its trigger no longer takes spacing, paints over its neighbour, takes a press or widens the page in a row whose app styles every child, such as `.row > * { display: inline-flex; padding: 4px 8px }`, in any layer, with or without `!important`, unless those styles also set its `position`, insets, `visibility` or `pointer-events`. Before, the item after a trigger with a hover preview or a popover sat one gap further away than the others.

@cixzhang
