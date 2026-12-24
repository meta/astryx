---
'@astryxdesign/core': patch
---

[fix] A `BottomSheet` keeps the transition timing its caller sets through a drag, with longhands such as `transitionDuration`, with the `transition` shorthand, or with both. Before, a drag cleared a caller's longhands, and a caller's shorthand turned the drag's suppression off. React also no longer warns about the shorthand beside the longhands.

@vjeux
