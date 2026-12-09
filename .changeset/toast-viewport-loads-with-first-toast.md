---
'@astryxdesign/core': patch
---

[perf] Toast: the toast viewport, its cards and the swipe load with the first toast, or once the page is idle, instead of with the page. A page that calls `useToast` loads about 95 KB gzip less up front when it has no other layer code, and about 27 KB less on a typical app page. A toast shown before the viewport loads waits and then shows; none is lost.

@cixzhang
