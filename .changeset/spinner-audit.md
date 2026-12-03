---
'@astryxdesign/core': patch
---

[fix] Spinner: an empty or blank `aria-label` or string `label` no longer leaves the loading indicator with no accessible name. An empty or blank value counts as unset. Without a `label`, a caller `aria-labelledby` still names the indicator first; otherwise a string label with text names it, else the translated "Loading". A standalone Spinner that shows no label text, has no caller `aria-labelledby` and had an empty or blank name now announces "Loading" when it appears after page load, as any other standalone Spinner does; one with label text or a caller `aria-labelledby` still announces that text. To silence a Spinner inside a control that already reports that it is busy, hide it with `aria-hidden`, as the docs now say.

@cixzhang
