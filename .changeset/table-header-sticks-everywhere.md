---
'@astryxdesign/core': minor
---

[breaking] Table: every Table's header and footer now stick to whatever scrolls around them, with no prop: the page, a ScrollableArea, a scrolling pane, or the Table's own region with `isScrollable`. In an AppShell with `height="auto"` the header sticks below the app bar instead of covering it, and in a Core scroll region it sticks to the region's top with no gap.

Migration: an app with its own sticky toolbar places it at `top: var(--astryx-app-shell-header-height, 0px)` and sets `--astryx-sticky-offset: calc(var(--astryx-app-shell-header-height, 0px) + <toolbar height>)` on an element around the toolbar and the Table. An app's own `overflow: auto` element inside an AppShell with `height="auto"` sets both to `0px` on it. Nothing else changes.

Thanks to @bezabyte, whose page-sticky header proposal first asked for this.
