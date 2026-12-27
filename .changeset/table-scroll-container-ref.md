---
'@astryxdesign/core': patch
---

[feat] Table: `scrollContainer` also takes a ref. The element it holds, such as a ScrollableArea's viewport, scrolls the rows, and the header and a footer stick to it while the Table's own region does not scroll its columns sideways. The Table keeps scrolling its own columns. While the ref holds no element around the Table that scrolls on the block axis (a plain wrapper or a Card doesn't), the Table scrolls as without the prop; in a ScrollableArea whose rows fit, the header sticks where any sticky element in it sticks, such as to the page.

@cixzhang
