---
'@astryxdesign/core': patch
---

[fix] An overlay's position marker after its trigger no longer takes spacing in a row whose app styles display every child, such as `.row > * { display: inline-flex }`. Before, the item after a trigger with a hover preview, a tooltip or a popover sat one gap further away than the others.

@cixzhang
