---
'@astryxdesign/core': patch
---

[fix] ContextMenu: in Chrome 133 for Android, a menu that opens without room at the press point, such as from an inline trigger at the end of a line of text, no longer freezes the page and crashes the tab. The menu now flips through named position options instead of the browser's flip tactics, and lands in the same place as before.

@vjeux
