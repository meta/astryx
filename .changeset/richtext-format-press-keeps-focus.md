---
'@astryxdesign/richtext': patch
---

[fix] RichTextEditorSelectionToolbar and RichTextEditorToolbar: a format button pressed from the keyboard keeps focus on the button. Before, focus moved back to the text with the words still selected, so the next key replaced them. A pointer press on a button that does not already have keyboard focus still leaves focus in the text.

@cixzhang
