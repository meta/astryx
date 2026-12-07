---
'@astryxdesign/core': patch
---

[fix] Tooltip, Popover, HoverCard and every other anchored layer open when an app renders them straight into a shadow root, as a web component that portals into its own root does. The layer mounts inline in that root. Before, it never mounted, and nothing opened.

@cixzhang
