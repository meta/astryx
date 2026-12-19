---
'@astryxdesign/core': patch
---

[fix] Anchored layers (Popover, DropdownMenu, Selector, Tooltip, and other `useLayer` surfaces in anchor mode) are placed by CSS anchor positioning alone, and nothing updates them on scroll. An open layer no longer reads layout or re-places itself when scrolling stops, and nothing watches whether its trigger is in view. A layer keeps the gutter while any part of its trigger is in view, and one whose trigger scrolls fully out of view goes with it. A layer that flipped to its other side keeps that side while it fits. In Chrome 134 to 158, a layer that the gutter holds at the viewport edge when a scroll starts can stay partly cut off after the scroll stops, until it reopens; Chrome 159 and later keep it inside the gutter.

@cixzhang
