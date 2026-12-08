---
'@astryxdesign/core': patch
---

[fix] A labelled Spinner gives the caller's `aria-labelledby`, `aria-describedby` and other `aria-*` props to its progressbar, not its wrapper, so a caller `aria-labelledby` names it (WCAG 2.2 SC 4.1.2, Name, Role, Value). `aria-hidden` stays on the wrapper, which it hides with its label. A string label names the progressbar through `aria-label` instead of `aria-labelledby` to the visible text, and a label that renders nothing (an empty or blank string, `false` or `true`) renders no wrapper and no text. This updates the naming order from the Spinner audit: a caller `aria-labelledby` wins on the progressbar, with or without a label.

@cixzhang
