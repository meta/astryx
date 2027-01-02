---
'@astryxdesign/richtext': patch
---

[fix] RichTextEditorToolbar's link form makes an auto-link it points at a new address a regular link, with the same text, so the Markdown export writes `[text](address)` and the new address survives a save and reload. Before, the auto-link kept showing its old address and the export wrote only that text.

@cixzhang
