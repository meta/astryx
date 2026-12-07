---
'@astryxdesign/richtext': patch
---

[fix] RichTextEditor applies the link rule a Markdown load already uses to two more ways a link enters the editor: a link typed with the Markdown link shortcut whose destination Markdown would not link stays as typed, and such a link in a `defaultValue` state loads as its text.

@cixzhang
