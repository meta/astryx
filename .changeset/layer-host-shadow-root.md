---
'@astryxdesign/core': patch
---

[fix] Tooltip, Popover, HoverCard and every other anchored layer open when an app renders them as a direct child of a shadow root, as a web component that portals straight into its own root does. The layer mounts inline in that root. Before, such a layer did not mount on its first show, and nothing opened. A layer inside an element in a shadow root already opened, and still does.

@cixzhang
