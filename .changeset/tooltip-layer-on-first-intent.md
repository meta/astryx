---
'@astryxdesign/core': patch
---

[perf] Tooltip: a tooltip's layer code now loads at the trigger's first hover, focus, tap or open request instead of with the page. The trigger keeps its ids and its hidden description from the first render, so assistive technology reads the description on the first focus as before, and the loaded layer answers the interaction that loaded it. Pages that only render Button, IconButton or Link load about 17–20 KB gzip less JavaScript at first. Nothing changes in the `Tooltip` or `useTooltip` API.

@cixzhang
