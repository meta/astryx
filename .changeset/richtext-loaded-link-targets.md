---
'@astryxdesign/richtext': patch
---

[fix] RichTextEditor and RichTextView keep a link whose destination Markdown would not link as plain text however it enters the document: a paste or drop, the Markdown link shortcut, an editor `defaultValue`, or a view `value`, a caller's own `LinkNode` subclass included. A typed link like that stays as the typed text, as a Markdown load keeps its source. The editor and the view then show the same links.

@cixzhang
