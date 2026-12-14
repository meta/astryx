---
'@astryxdesign/core': patch
---

[perf] A Table with pinned columns (`useTableStickyColumns`) no longer reads layout inside each commit of the component that calls the hook, while its scroll container holds the same table. There, two updates in one frame now lay the page out once instead of twice. The edge shadows and the pinned dividers are unchanged.

@cixzhang @cheema-corellian
