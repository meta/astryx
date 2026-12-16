---
'@astryxdesign/core': patch
---

[fix] A labelled Spinner is now one progressbar: the outer element carries `role="progressbar"`, with the ring and the label inside it, so the caller's `aria-labelledby`, `aria-describedby` and other `aria-*` props name and describe it (WCAG 2.2 SC 4.1.2, Name, Role, Value). A string label is its `aria-label` unless the app names the Spinner, and then its visible text is not read a second time; when the app names the Spinner, the label's text stays readable. The caller's `aria-hidden` hides the whole Spinner, label included, and a caller `role` replaces `progressbar`, as it does without a label. A label of `false`, `true`, or an empty or blank string renders as no label. A test that found a labelled Spinner's progressbar inside its outer element now finds the outer element.

@cixzhang
