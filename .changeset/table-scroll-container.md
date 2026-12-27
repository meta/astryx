---
'@astryxdesign/core': patch
---

[feat] Table: `scrollContainer` sets where the rows scroll, and the header sticks to it. `'page'` lets the page scroll the rows while the header stays at the top of the window; `'table'` scrolls the rows inside the space the Table's parent gives it, so a toolbar or footer beside it stays in view. With `'page'`, while the columns are wider than the Table and scroll sideways, the header stays in flow. With `'page'`, a Table with a rows capability renders every row. A Table without the prop is unchanged.

@cixzhang
