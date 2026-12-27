---
'@astryxdesign/core': patch
---

[feat] Table: `scrollContainer` also takes a ref. The element it holds, such as a ScrollableArea's viewport, scrolls the rows, and the header and a footer stick to it. When that element scrolls sideways too, it also scrolls the columns, and pinned columns and their edge shadows follow it. While the ref holds no element around the Table, the Table scrolls as without the prop.

@cixzhang
