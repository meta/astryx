---
'@astryxdesign/core': patch
---

[fix] Anchored layers (Popover, DropdownMenu, Selector, Tooltip, and other `useLayer` surfaces in anchor mode) are placed by CSS anchor positioning alone. An open layer no longer reads layout to place itself when scrolling stops, and nothing watches whether its trigger is in view. Placement stays the same: a layer whose trigger runs partly past the viewport edge returns inside the gutter once scrolling stops, one whose trigger scrolls fully out of view goes with it, and a layer that flipped to its other side keeps that side until it reopens.

@cixzhang
