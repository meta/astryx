---
'@astryxdesign/core': patch
---

[fix] Spinner: an empty or blank `aria-label` or string `label` no longer leaves the loading indicator with no accessible name. The indicator falls back to the next name in its order: a non-empty string label, then the translated "Loading". The docs say when to hide a Spinner with `aria-hidden`.

@cixzhang
