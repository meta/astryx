---
'@astryxdesign/core': patch
---

[fix] Tokenizer: once `maxEntries` is reached, text typed into the field no longer opens a popup that reads "No results found" while more choices match, and no "Create" entry is offered. The popup stays closed until an entry is removed.

@cixzhang
