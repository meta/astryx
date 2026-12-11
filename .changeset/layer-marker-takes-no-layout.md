---
'@astryxdesign/core': patch
---

[fix] An overlay's position marker after its trigger no longer takes spacing or draws an empty chip in a row whose app styles every child, such as `.row > * { display: inline-flex; padding: 4px 8px }`, in any layer, with or without `!important`, unless those styles also set its `position`, an inset or `visibility`; under a transformed ancestor, an inset can still widen the page. Before, the item after a trigger with a hover preview or a popover sat one gap further away than the others, beside an empty chip.

@cixzhang
