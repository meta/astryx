---
'@astryxdesign/richtext': patch
---

[fix] RichTextEditor keeps a pasted or dropped link whose destination Markdown would not link as plain text, as it already does when the same link is loaded from Markdown, so the stored content and its Markdown export hold only links Markdown renders.

@cixzhang
