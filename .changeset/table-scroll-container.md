---
'@astryxdesign/core': patch
---

[feat] Table: the header and a TableFooter now stick on their own, to whatever scrolls around the Table: the page, a pane, or the Table itself. When a Stack, flex or grid layout gives the Table less height than its rows need, the Table scrolls its rows and its header sticks inside it; otherwise the rows scroll with the page or pane, as before. Wide columns still scroll inside the Table, and while they do, the header scrolls with the rows.

`isScrollable={false}` lets the scroller around the Table do all the scrolling: the Table adds no scroll area or tab stop, and a scrolling pane scrolls its rows and columns while the header sticks to the pane's top. Use it for a wide Table inside a scrolling pane.

If your app has its own sticky toolbar above a Table, the Table header now sticks at the top of the same scroller, under the toolbar. Give the toolbar a higher `z-index`, or put the Table in its own scrolling pane below the toolbar.

Thanks to @bezabyte, whose page-sticky header proposal first asked for this.

@cixzhang
