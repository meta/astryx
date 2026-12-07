---
'@astryxdesign/core': patch
---

[fix] HoverCard: when the caller closes a card (`isOpen={false}`) while focus is inside it and the trigger cannot take focus at that moment (natively disabled, hidden or removed), the next focus on the trigger after the caller lets go of `isOpen` opens the card again.

@cixzhang
