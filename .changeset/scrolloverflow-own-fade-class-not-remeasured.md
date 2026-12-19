---
'@astryxdesign/core': patch
---

[perf] A scrolling `TabList` no longer reads its scroll geometry a second time when its edge fade moves between start, both and end. The fade is a class chosen from the edges `useScrollOverflow` has just measured, and the hook used to observe that class write as a change to the content and measure again (it now skips a class write that only sets the fade's own classes), forcing another style and layout pass for each such change. A fade that appears or clears as the strip starts or stops overflowing swaps the `stripScroll` class too, so it still measures. An app's own class or style change, including one made in the same commit as an edge change, and tabs added or removed, still measure.

@HelloOjasMutreja @duytbp
