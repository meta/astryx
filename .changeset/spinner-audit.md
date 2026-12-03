---
'@astryxdesign/core': patch
---

[fix] Spinner: an empty or blank `aria-label` or string `label` no longer leaves the loading indicator with no accessible name. An empty or blank value counts as unset for the name. The name comes from, in order: when no `label` is passed (an empty or blank `label` still renders the labelled layout), a caller `aria-labelledby` that references text; then an `aria-label` with text; then a string `label` with text; then the translated "Loading". A standalone Spinner that shows no label text, has no caller `aria-labelledby` that references text and had an empty or blank name now announces "Loading" when it appears after page load, as any other standalone Spinner does; one with label text or a caller `aria-labelledby` that references text still announces that text. To silence a Spinner inside a control that already reports that it is busy, hide it with `aria-hidden`, as the docs now say.

@cixzhang
