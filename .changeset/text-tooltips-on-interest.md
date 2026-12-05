---
'@astryxdesign/core': patch
---

[perf] Truncated text in Text, Heading and table cells loads its tooltip's code on the first hover, tap or keyboard focus. A truncating table header or a Button label loads its cut-text code on the first keyboard focus, then shows the full text only when it is cut. Neither preloads after the page's first paint any more, so a page where nobody hovers, taps or keyboard-focuses these controls no longer loads that code; the first tooltip can take a moment to appear.

@cixzhang
