---
'@astryxdesign/core': patch
---

[fix] Spinner: an empty or blank `aria-label` or string `label` no longer leaves the loading indicator with no accessible name. An empty or blank value counts as unset, so the indicator is named by a string label that is not empty or blank, else the translated "Loading". An unlabelled standalone Spinner with an empty or blank `aria-label` now announces "Loading", like any other standalone Spinner. To silence a Spinner inside a control that already reports that it is busy, hide it with `aria-hidden`, as the docs now say.

@cixzhang
