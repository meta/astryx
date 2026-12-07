---
'@astryxdesign/richtext': patch
---

[fix] RichTextEditor keeps a pasted or dropped link whose destination Markdown would not link as plain text, the same rule a Markdown load already applies, so a paste or drop no longer adds a link Markdown would not render to the stored content or its Markdown export.

@cixzhang
