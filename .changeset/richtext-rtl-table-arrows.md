---
'@astryxdesign/richtext': patch
---

[fix] RichTextEditor: in a right-to-left table whose cell text reads right to left, ArrowLeft at the start of a cell's text and ArrowRight at its end move the caret into the text, toward the key's side. Before, they moved the caret to the cell on the other side.

@cixzhang
