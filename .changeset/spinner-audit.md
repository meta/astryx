---
'@astryxdesign/core': patch
---

[fix] Spinner: an empty or blank `aria-label` or string `label` no longer leaves the loading indicator with no accessible name. An empty or blank value counts as unset, so the indicator is named by a string label that is not empty or blank, else the translated "Loading". A standalone Spinner that shows no label text and had an empty or blank name now announces "Loading" when it appears after page load, as any other standalone Spinner does; one with label text still announces that text. To silence a Spinner inside a control that already reports that it is busy, hide it with `aria-hidden`, as the docs now say.

@cixzhang
