---
'@astryxdesign/core': patch
---

[fix] BottomSheet: a no-scrim sheet (`hasScrim={false}`) whose focused content leaves in the same update that closes the sheet (content rendered only while it is open) now returns focus to its opener, as it does when that content stays, instead of leaving focus on the page body. Focus the person moved out of the sheet before it closed still stays where it went.
