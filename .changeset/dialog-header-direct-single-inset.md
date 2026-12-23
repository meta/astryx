---
'@astryxdesign/core': patch
---

[fix] DialogHeader: placed directly in a Dialog, or in a Section inside one, the header now sits where it sits in a Layout header slot. Its title was 32 px from the dialog's edge and its close action 24 px (the dialog's padding plus the header's own inset); they are now 16 px and 8 px, as in the slot.

@cixzhang
