---
'@astryxdesign/richtext': patch
---

[fix] RichTextEditor and RichTextView render a link whose destination Markdown would not link as plain text however it enters the document: a paste or drop, the Markdown link shortcut, an auto-link match, an editor `defaultValue`, or a view `value`, a caller's own `LinkNode` subclass included. Such an auto-link stays in the document unlinked, without its destination, and renders as text. A typed link like that stays as the typed text, as a Markdown load keeps its source. The editor and the view then show the same links. Applying an address from the toolbar's Edit link to any unlinked auto-link, one a person unlinked included, now makes it a link to that address; before, the address was saved and the text stayed plain.

@cixzhang
