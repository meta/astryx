---
'@astryxdesign/richtext': patch
---

[fix] RichTextEditorAutoLinkPlugin stores a matcher URL with a `javascript:`, `vbscript:` or `data:` scheme as `about:blank`, a caller's matcher included, and `onChange` reports such a URL, new or previous, as `about:blank`. Any other URL, a path or a fragment included, stays as the matcher returns it.

@cixzhang
