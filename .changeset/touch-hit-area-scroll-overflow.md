---
'@astryxdesign/core': patch
---

[fix] Under a coarse pointer, a control's measured touch hit area now stops at the content edge of its nearest scroll or clip container below the page root, so a short control at the end of a fitting `ScrollableArea` or `DropdownMenu` sheet no longer makes it scroll. The page's own scroller and hit areas drawn only in CSS are not changed.

@jiunshinn
