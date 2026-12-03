---
'@astryxdesign/core': patch
---

[fix] BottomSheet: a no-scrim sheet (`hasScrim={false}`) whose focused content was removed while the sheet was open, in the same update that closes the sheet or earlier with focus left on the page body, now returns focus to its opener when it closes, as it does when that content stays, instead of leaving focus on the page body. Focus the person moved out of the sheet before it closed still stays where they put it.

@cixzhang
