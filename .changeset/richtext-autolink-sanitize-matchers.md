---
'@astryxdesign/richtext': patch
---

[fix] RichTextEditorAutoLinkPlugin passes every matcher's URL through the link sanitizer, a caller matcher's included, so a link never stores or reports a scheme other than http, https, mailto or tel.

@cixzhang
