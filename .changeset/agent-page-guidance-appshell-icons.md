---
'@astryxdesign/cli': patch
'@astryxdesign/core': patch
---

[docs] The layout doc asks for exactly one main landmark per page: AppShell's, with its skip link, or outside AppShell the page's own content area (or its `Center` root when it has no content area), and LayoutContent's docs say not to set its `role` to `main` inside AppShell. The agent guidance `astryx init` writes sends icons through `Icon`, with a built-in meaning where one fits, so a theme can swap the artwork, and Icon's docs say not to render an icon library's components on their own.

@cixzhang
