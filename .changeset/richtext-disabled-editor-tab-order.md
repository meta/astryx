---
'@astryxdesign/richtext': patch
---

[fix] A disabled RichTextEditor stays in the tab order and is announced as disabled, as every disabled Astryx control is, so keyboard and screen-reader users can find it and hear why it takes no input. It still refuses input, and its links still do not navigate and are not tab stops.

@cixzhang
