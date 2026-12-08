---
'@astryxdesign/richtext': patch
---

[fix] RichTextEditorToolbar's link form keeps an auto-link at its own address when a selection that runs past it is linked, so its text and its destination still match. A selection made only of auto-links still edits them.

@cixzhang
