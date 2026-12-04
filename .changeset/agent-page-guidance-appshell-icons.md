---
'@astryxdesign/cli': patch
'@astryxdesign/core': patch
---

[docs] The layout doc puts every page frame inside AppShell, which gives the page its main landmark and a skip link, and LayoutContent's docs point the main landmark there. The agent guidance `astryx init` writes sends icons through `Icon` so a theme can swap the artwork, and Icon's docs say not to render an icon library's components on their own.

@cixzhang
