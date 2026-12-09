---
'@astryxdesign/core': patch
---

[fix] Long words wrap the same way across Core: Blockquote, Markdown and the compact FileInput prompt break a word only when it alone is wider than the line (`overflow-wrap: anywhere`), and the Text inside them follows. Chat bubbles, the chat composer, pasted-text previews, inline Code, Tooltip and MetadataList labels move from the deprecated `word-break: break-word` to `overflow-wrap: anywhere`, which wraps the same way.

@cixzhang
