---
'@astryxdesign/core': patch
---

[fix] `useTreeFocus`: when the item selector is scoped to the container, arrow keys move to the next or previous enabled row instead of jumping to the first or last row. With roving tabindex, focusing a control in an enabled row moves the Tab stop to that row. This fix covers trees in the page's own document, outside shadow roots.

@cixzhang
