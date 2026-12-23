---
'@astryxdesign/core': patch
---

[feat] Table: `scrollContainer` sets where the rows scroll, and the header sticks to it. `'page'` lets the page scroll the rows while the header stays at the top of the window; `'table'` scrolls the rows inside the space the Table's parent gives it, so a toolbar or footer beside it stays in view. A Table without the prop is unchanged.

@cixzhang
