---
'@astryxdesign/richtext': patch
---

[fix] RichTextEditor, RichTextView: in Safari, a table wider than the editor keeps its column widths and scrolls inside its wrapper, as in other browsers and core Markdown, instead of squeezing to the editor's width and breaking its words one letter per line.

@cixzhang
