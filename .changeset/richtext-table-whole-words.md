---
'@astryxdesign/richtext': patch
---

[fix] `RichTextEditor`, `RichTextView`: on a narrow screen, a table keeps its words whole. Each column is at least as wide as its longest word, as in core `Markdown`, and the table scrolls inside its own region. Before, words such as "Monday" broke over two lines in the middle.

@cixzhang
