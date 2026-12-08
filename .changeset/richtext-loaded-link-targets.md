---
'@astryxdesign/richtext': patch
---

[fix] RichTextEditor and RichTextView keep a link whose destination Markdown would not link as plain text however it enters the document, a loaded `defaultValue` or `value` included, so the editor and the view show the same links. This applies to a caller's own `LinkNode` subclass too.

@cixzhang
