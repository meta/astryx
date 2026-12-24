---
'@astryxdesign/core': patch
---

[fix] A clickable `Token` passes a caller's `aria-label` to its inner button, so tokens with the same visible label (two "Invoice" chips) read as different buttons to screen readers. Before, the `aria-label` sat on the outer `span`, and every such button read only its visible label.

Reported by:

@duytbp
@rheatkhs
