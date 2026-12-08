---
'@astryxdesign/core': patch
---

[fix] A labelled Spinner gives the caller's `aria-labelledby`, `aria-describedby` and other `aria-*` props to its progressbar, not its wrapper, so a caller `aria-labelledby` names it. A string label names the progressbar through `aria-label` instead of `aria-labelledby` to the visible text, and an empty or blank string label renders no text. This updates the naming order from the Spinner audit: a caller `aria-labelledby` wins on the progressbar, with or without a label.

@cixzhang
