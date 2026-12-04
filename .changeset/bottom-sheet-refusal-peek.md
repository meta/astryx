---
'@astryxdesign/core': patch
---

[feat] BottomSheet takes an optional `isClosePending` prop for a standalone sheet: set it while you ask about a close you refused in `onOpenChange`, such as with a discard confirmation, and, while no sheet covers it, the sheet waits low at its peek instead of springing back. A sheet with a peek snap point waits there; any other sheet keeps a quarter of its fully open height in view, with its grab handle above the screen's edge, and, while it waits, takes no pull, press or focus whenever your confirmation is modal, or the sheet's content holds no frame (`iframe`, `object`, `embed`, `fencedframe`) and no closed shadow root. When the flag turns false with the sheet still open, it returns to where it was; when the uncovered sheet closes, it leaves from the peek. Set it in the update that refuses a swipe and the move continues the swipe, unless motion is reduced (it then cross-fades or changes at once), a confirmation sheet covers the sheet in that update (it then recedes where it rests) or the swipe came before the sheet finished loading its wait, which starts when the sheet opens (it then settles from rest). The default, `false`, keeps today's behavior. The Tokenizer and PowerSearch sheets set it while their discard confirmations ask.

@imdreamrunner
