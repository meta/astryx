---
'@astryxdesign/richtext': patch
---

[fix] RichTextEditorToolbar's link form no longer makes a new link of whitespace or a line break alone when it links a selection, such as the space between two auto-links it keeps. A new blank link beside a link it merges into is kept, so two links joined by a space that both take the new address, with the same title, still become one link. Such a link showed nothing but was still a keyboard stop and was written to the Markdown export. A whitespace-only link that was already in the document is left as it is.

@cixzhang
