---
'@astryxdesign/core': patch
---

[perf] Toast: the swipe holds its touch on the card itself, so a page that shows toasts no longer loads the gesture system for it (about 24 KB gzip less on a toast-only page).

@cixzhang
