---
'@astryxdesign/richtext': patch
---

[fix] With the caret in an unlinked auto-link, RichTextEditorToolbar's Link button is no longer pressed, and its link form opens as Insert link with no Remove, as for the plain text the auto-link shows. Before, the button looked pressed and the form opened as Edit link. Applying an address there still links the auto-link's own words.

@cixzhang
