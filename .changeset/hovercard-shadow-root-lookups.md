---
'@astryxdesign/core': patch
---

[fix] HoverCard: inside a shadow root, Escape from the card closes it and returns focus to the trigger, and focus moving from the trigger into the card keeps it open. The hook found the card in the document, where a card in a shadow root is not.

@cixzhang
