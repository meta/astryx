---
'@astryxdesign/richtext': patch
---

[fix] RichTextEditorSelectionToolbar and RichTextEditorToolbar: a format button pressed from the keyboard keeps focus on the button. Before, focus moved back to the text with the words still selected, so the next key replaced them. A pointer press still leaves focus in the text.

@cixzhang
