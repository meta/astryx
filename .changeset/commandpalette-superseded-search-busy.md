---
'@astryxdesign/core': patch
---

[fix] `CommandPalette` stops showing its loading spinner when the current search answers. Before, a search that a newer query replaced kept the palette busy until its own request answered, so a slow or lost request left the spinner on beside the current results.

@cixzhang
