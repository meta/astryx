---
'@astryxdesign/core': patch
---

[fix] Table column resize: a cancelled drag gives every resizable column the sizes it had before the drag, its declared width and floor, a saved width, or an earlier resize's width, and keeps a width the app wrote during the drag. Before, a cancel cleared every resizable column's sizes, so the columns fell to equal automatic widths and lost their floors.

@cixzhang
