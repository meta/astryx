---
'@astryxdesign/core': patch
---

[fix] Anchored layers (Popover, DropdownMenu, Selector, Tooltip, and other `useLayer` surfaces in anchor mode) are placed by CSS anchor positioning alone. Nothing runs when scrolling stops: an open layer reads no layout and is not placed again, and nothing watches whether its trigger is in view. While any part of the trigger is in view, the layer keeps its gap from the viewport edge; once the trigger scrolls fully out of view, the layer goes with it. A layer that flipped to its other side keeps that side while it still fits. Selector no longer measures its list again when scrolling stops. In older Chromium versions, a layer pressed against the viewport edge when a scroll starts can stay partly cut off, or off its trigger, until it reopens.

@cixzhang
