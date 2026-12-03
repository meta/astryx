---
'@astryxdesign/core': patch
---

[fix] `OverflowList` counts each child as one item, whatever DOM it renders. Before, it counted DOM elements, so a child that rendered more than one element, such as an `IconButton` with a `tooltip`, or a `display: contents` wrapper, such as a `Tooltip` around a button, threw the count off: the row never collapsed and its items overlapped what came after. The visible row's markup is unchanged. An item is now measured with its margins, as it takes room in the visible row.

@cixzhang
