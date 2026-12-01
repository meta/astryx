---
'@astryxdesign/core': patch
---

[fix] `Dialog`, `AlertDialog`, `Drawer`, `BottomSheet` and `Lightbox` keep `onOpenChange` a required prop in their types, with no extra development-only check when it is missing. Nothing changes for TypeScript callers or in production.

@josephfarina
