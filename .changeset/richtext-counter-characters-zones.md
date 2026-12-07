---
'@astryxdesign/richtext': patch
---

[fix] RichTextEditor's `maxLength` counter counts user-perceived characters, so an emoji counts once, and announces the count only when an edit enters the last 20% of the limit or goes over it, as TextArea does, instead of on every edit near the limit.

@cixzhang
