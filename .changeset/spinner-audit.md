---
'@astryxdesign/core': patch
---

[fix] Spinner: an empty or blank `aria-label` or string `label` no longer leaves the loading indicator with no accessible name. The indicator falls back to a non-empty string label, else the translated "Loading", and a standalone Spinner with an empty `aria-label` now announces "Loading" like any other standalone Spinner. To silence a Spinner inside a control that already reports that it is busy, hide it with `aria-hidden`, as the docs now say.

@cixzhang
