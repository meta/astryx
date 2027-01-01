---
'@astryxdesign/core': patch
'@astryxdesign/cli': patch
---

[feat] Table: the new `sticky` prop makes the header, and optionally a TableFooter, stick to whatever scrolls around the Table: the page, a pane, or the Table itself. (For a wide Table on a page, see below.) Pass it the capability `useTableSticky` returns, as in `const sticky = useTableSticky({isFooterSticky: true, headerOffset: 56}); <Table sticky={sticky} />`; a Table without it loads no sticky code. It works with data and with a Table built from parts; `useTableSticky` takes `isHeaderSticky` (default `true`), `isFooterSticky` (default `false`), `headerOffset` and `footerOffset` in pixels. A stuck header and footer have a solid surface: `--table-sticky-background` (the same as pinned columns), else the card color; a theme restyles them with `backgroundColor` on `table-header` and `table-footer`, and pinned header cells follow the header. A row brought into view by focus, `scrollIntoView` or a `#link` stops clear of the stuck header and footer. The CLI has a runnable example. With `sticky`, a Table that a Stack, flex or grid layout gives less height than its rows need scrolls its rows, with the header stuck inside it. Without `sticky`, Tables look and scroll as before, with one fix: a wide Table that a Stack, flex or grid layout already shrinks now scrolls the rows it used to cut off, with the same size and Tab stop.

`isScrollable={false}` makes the Table no scroll container, so the page or pane around it scrolls its rows and columns. With wide columns and `sticky`, the header stays stuck to the page in Chrome 156 and later; in Safari and Firefox it scrolls with the rows unless the Table has `isScrollable={false}` inside a scrolling pane, or sits in a Stack with a set height.

If your app has a sticky or fixed bar before a Table that uses `sticky`, give the bar a `z-index` of 1 or more, and pass its height as `headerOffset`.

Thanks to @bezabyte, whose page-sticky header proposal first asked for this.

@cixzhang
