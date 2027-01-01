---
'@astryxdesign/richtext': patch
---

[fix] RichTextEditor: in a right-to-left table, ArrowLeft and ArrowRight move toward their own side at the edge of right-to-left cell text and in an empty cell. At the text edge a key points into, the caret now moves into the text, and an empty cell is left toward the key. Before, both moved the caret to the cell on the other side.

@cixzhang
