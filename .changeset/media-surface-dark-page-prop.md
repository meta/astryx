---
'@astryxdesign/core': patch
---

[perf] A Toast page loads a little less JavaScript: the toast's card names the side it takes on a dark page directly on its internal media surface, without a context provider. Toasts look and behave as before.

@cixzhang
