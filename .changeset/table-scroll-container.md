---
'@astryxdesign/core': patch
---

[feat] Table: `useTableStickySections` makes the header, and optionally a TableFooter, stick to whatever scrolls around the Table: the page, a pane, or the Table itself. Pass it in `plugins`; it works with data and with a Table built from parts, and takes `isHeaderSticky` (default `true`), `isFooterSticky` (default `false`), `headerOffset` and `footerOffset` in pixels. A stuck header is translucent and blurs the rows under it, so it matches any surface. Without the plugin, headers and footers look and behave as before.

When a Stack, flex or grid layout gives a Table less height than its rows need, the Table now scrolls its rows; otherwise they scroll with the page or pane, as before. Wide columns still scroll inside the Table. With the plugin, in Chromium the header also sticks to the page while the columns scroll sideways; in Safari and Firefox it scrolls with the rows there. Put a wide Table that needs a sticky header in a Stack with a set height.

If your app has a sticky or fixed bar before a Table that uses the plugin, give the bar a `z-index` of 1 or more, and pass its height as `headerOffset`.

Thanks to @bezabyte, whose page-sticky header proposal first asked for this.

@cixzhang
