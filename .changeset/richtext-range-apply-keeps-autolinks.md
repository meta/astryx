---
'@astryxdesign/richtext': patch
---

[fix] RichTextEditorToolbar's link form keeps a live auto-link at its own address when a selection holds it and other text, so the auto-link's text and its destination still match; the other text is linked. A selection whose only text is in auto-links still edits them.

@cixzhang
