---
'@astryxdesign/core': patch
---

[perf] Truncated text (Text, Heading, table cells and headers) loads its tooltip's code on the first hover, tap or keyboard focus, as Core's other pop-up layers do, instead of preloading it after the page's first paint. A page where nobody hovers truncated text no longer loads tooltip code; the first tooltip can take a moment to appear.

@cixzhang
