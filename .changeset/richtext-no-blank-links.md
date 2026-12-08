---
'@astryxdesign/richtext': patch
---

[fix] RichTextEditorToolbar's link form makes no link of whitespace or a line break alone when it links a selection, such as the space between two auto-links. Two links joined by a space still become one link. Such a link showed nothing but was still a keyboard stop and was written to the Markdown export. A whitespace-only link that was already in the document is kept when the selection covers only that link; a selection that runs past it on both sides links it into the new link.

@cixzhang
