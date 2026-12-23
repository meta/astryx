---
'@astryxdesign/richtext': patch
---

[fix] RichTextEditor and RichTextView render a link whose destination Markdown would not link as plain text however it enters the document: a paste or drop, the Markdown link shortcut, an auto-link match, an editor `defaultValue`, or a view `value`, a caller's own `LinkNode` subclass included. Such an auto-link renders as text: it stays in the document unlinked and without its destination, or becomes plain text when `RichTextEditorAutoLinkPlugin` no longer recognizes it. A typed link like that stays as the typed text, as a Markdown load keeps its source. The editor and the view then show the same links. Applying an address from the toolbar's link form to any unlinked auto-link, one a person unlinked included, now makes it a link to that address; before, the address was saved and the text stayed plain.

@cixzhang
