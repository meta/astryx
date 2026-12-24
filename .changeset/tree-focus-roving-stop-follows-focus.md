---
'@astryxdesign/core': patch
---

[fix] `useTreeFocus` (and so `TreeList`): with `hasRovingTabIndex`, a click or programmatic focus on an item now moves the tree's single tab stop to that item, instead of leaving `tabindex="0"` on the previous one. A host whose items are not `role="treeitem"` and passes its own `itemSelector` now gets its arrow keys too.

@AKnassa
