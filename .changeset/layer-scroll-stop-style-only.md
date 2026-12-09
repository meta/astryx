---
'@astryxdesign/core': patch
---

[fix] Anchored layers (Popover, DropdownMenu, Selector, Tooltip, and other `useLayer` surfaces in anchor mode) are placed by CSS anchor positioning, with one style-only re-resolve when scrolling stops. An open layer no longer reads layout to place itself when scrolling stops, and nothing watches whether its trigger is in view; only the software keyboard's cap and Selector's selected-item overlay still read a box to place a layer. A layer keeps the gutter while any part of its trigger is in view, and one whose trigger scrolls fully out of view goes with it. In Chrome 144 and later, a layer that a scroll carries past the viewport edge returns inside the gutter once scrolling stops; Chrome 134 to 143 leave it there until it reopens. A layer that flipped to its other side keeps that side while it fits.

@cixzhang
