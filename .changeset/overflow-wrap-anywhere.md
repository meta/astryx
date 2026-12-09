---
'@astryxdesign/core': patch
---

[fix] Chat bubbles, the chat composer, pasted-text previews, inline Code, Tooltip, a truncated Text's tooltip and MetadataList labels wrap long words with `overflow-wrap: anywhere` instead of the deprecated `word-break: break-word`. They wrap the same way as before, and the Text inside them now follows the same rule.

@cixzhang
