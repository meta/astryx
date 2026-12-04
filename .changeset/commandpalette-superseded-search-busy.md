---
'@astryxdesign/core': patch
---

[fix] A search that a newer query replaced no longer keeps `CommandPalette` busy: the loading spinner ends when the current search answers, unless another async transition on the page is still pending. Before, the replaced search kept the palette busy until its own request answered, so a slow or lost request left the spinner on beside the current results.

@cixzhang
