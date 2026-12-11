---
'@astryxdesign/core': patch
---

[fix] An overlay's position marker after its trigger no longer takes spacing, draws an empty chip, or adds page width or click area in a row whose app styles every child, such as `.row > * { display: inline-flex; padding: 4px 8px }`, in any layer, with or without `!important`, unless that rule also sets the marker's own box (its position, inset, size or visibility). Under an ancestor that creates a containing block for fixed elements (for example a transform, filter, perspective, `will-change` or `contain`), the marker is placed in that ancestor, so such a rule can still widen it. Before, the item after a trigger with a hover preview or a popover sat one gap further away than the others, beside an empty chip.

@cixzhang
