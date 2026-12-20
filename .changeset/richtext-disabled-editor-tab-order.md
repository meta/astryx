---
'@astryxdesign/richtext': patch
---

[fix] A disabled RichTextEditor stays in the tab order and is announced as disabled, so keyboard and screen-reader users can find it and hear why it takes no input. Under keyboard focus it shows the field's focus ring. It still refuses input, and its links still do not navigate and are not tab stops.

@cixzhang
