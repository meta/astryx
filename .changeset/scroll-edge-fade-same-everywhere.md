---
'@astryxdesign/core': patch
---

[fix] Table and CodeBlock: an overflowing table or code block no longer fades its edges on phones and tablets only. Their native scrollbar marks the overflow, and the edge fade is the same on every device: none. Tokenizer's grouped strip, which hides its scrollbar, keeps its fade on every device.

@cixzhang
