---
'@astryxdesign/core': patch
---

[fix] `useScrollOverflow` commits an edge change in the scroll event itself. Before, on a busy page, a scroll arrow whose edge had just run out could stay for one more press, and that press reached neither the arrow nor the item under it. `Carousel`'s edge buttons now stop taking presses in the scroll event that runs their edge out.

@cixzhang
