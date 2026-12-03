---
'@astryxdesign/core': patch
---

[fix] BottomSheet: a standalone no-scrim sheet (`hasScrim={false}`, not a `BottomSheetSwitcher` step) whose focused content was removed while the sheet was open, in the same update that closes the sheet or earlier with focus still on the page body when the sheet closes, now returns focus to its opener when it closes, as it does when that content stays, instead of leaving focus on the page body. Focus the person moved out of the sheet before it closed still stays where they put it, unless `finalFocusRef` names a target.

@cixzhang
