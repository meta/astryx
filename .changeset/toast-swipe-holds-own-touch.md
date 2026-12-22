---
'@astryxdesign/core': patch
---

[perf] Toast: the swipe holds its touch with a small one-way touch hold on its card, so a page that shows toasts no longer loads the gesture system for it (about 24 KB gzip less on a toast-only page). The swipe feels the same.

@cixzhang
