---
'@astryxdesign/core': patch
---

[fix] An overlay's position marker after its trigger no longer takes spacing in a row whose app styles display every child, such as `.row > * { display: inline-flex }`, in any layer, with or without `!important`, unless those styles also set its `position`. Before, the item after a trigger with a hover preview or a popover sat one gap further away than the others.

@cixzhang
