---
'@astryxdesign/core': patch
---

[chore] CommandPalette ends its waiting searches from the Effect that syncs its search source, in place of a second Effect that ran only at unmount. A search that slot content starts while the palette is closed now also ends when the search source changes.

@cixzhang
