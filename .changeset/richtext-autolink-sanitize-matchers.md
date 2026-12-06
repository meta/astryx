---
'@astryxdesign/richtext': patch
---

[fix] RichTextEditorAutoLinkPlugin's links, a caller's matchers included, follow the editor's link-safety rule: a URL whose scheme the rule blocks is stored, and reported through `onChange`, as `about:blank`. Any other URL, a path or a fragment included, stays as the matcher returns it.

@cixzhang
