---
'@astryxdesign/core': patch
---

[perf] Truncated text in Text, Heading and table cells loads its tooltip's code on the first hover, tap or keyboard focus, and a cut table header or Button label loads its code on the first keyboard focus, instead of preloading it after the page's first paint. A page where nobody hovers, taps or focuses truncated text no longer loads that code; the first tooltip can take a moment to appear.

@cixzhang
