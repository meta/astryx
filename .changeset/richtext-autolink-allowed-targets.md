---
'@astryxdesign/richtext': patch
---

[fix] RichTextEditorAutoLinkPlugin links a caller's matcher only to a relative URL or one with the http, https, mailto or tel scheme, the same schemes a link entered by hand may use. Text whose URL uses another scheme, `sms:` included, stays text.

@cixzhang
