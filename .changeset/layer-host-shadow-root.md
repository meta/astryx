---
'@astryxdesign/core': patch
---

[fix] Tooltip, Popover, HoverCard and every other anchored layer open when an app renders them as a direct child of a shadow root, as a web component that portals straight into its own root does. The layer mounts inline in that root. Before, a layer that is a direct child of the root from its first render did not mount, and nothing opened. A layer inside an element in a shadow root already opened, and still does.

@cixzhang
