---
'@astryxdesign/richtext': patch
---

[fix] RichTextEditor's `maxLength` counter counts user-perceived characters, so an emoji counts once, and announces the count when an edit enters the last 20% of the limit or goes over it, as TextArea does, instead of on every edit near the limit. As in TextArea, the first edit after mount announces the near or over zone it lands in, and the counter's part of the editor's description reads only current/max.

@cixzhang
