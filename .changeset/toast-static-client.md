---
'@astryxdesign/core': patch
---

[perf] The toast fallback viewport (a toast shown with no `LayerProvider`) creates its React root at once, with no separate load of `react-dom/client`.

@cixzhang
