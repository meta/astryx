---
'@astryxdesign/core': patch
---

[fix] Button: a press on the icon in a Button's leading `icon` slot targets the Button's content box, not the icon's `<svg>`, unless the icon takes pointer events back (the field clear button's glyph does, so it keeps its hover). When a theme maps each icon to its own component and a state change swaps the icon, a click handler or click logging that reads the press target after the swap still finds an element in the page. A theme's `:hover` style on an icon in a Button's leading slot no longer matches, and a handler, native `title` or Tooltip on the icon itself no longer gets the pointer unless the icon sets `pointer-events: auto`; style and handle the Button instead.

@nynexman4464
