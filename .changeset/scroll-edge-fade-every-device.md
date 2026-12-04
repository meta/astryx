---
'@astryxdesign/core': patch
---

[fix] Table and CodeBlock: a viewport that hides content sideways now fades its hidden edges the same way on every device, as Tokenizer's grouped strip already did. Desktop users with a mouse or trackpad see the fade too, so they can tell there is more to scroll. A classic scrollbar stays crisp under the fade.

@josephfarina
