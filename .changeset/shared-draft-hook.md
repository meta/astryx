---
'@astryxdesign/core': patch
---

[chore] `DropdownMenu` and `TransferListSelector` keep their drafts in one shared internal hook: a menu still reopens at its top level after it closes inside a submenu, and a transfer list selector's Cancel still discards the staged draft. No public API changes.

@cixzhang
