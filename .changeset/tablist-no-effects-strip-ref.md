---
'@astryxdesign/core': patch
---

[chore] TabList registers its resize observation and its development-only strip check from the strip's ref callback, in place of two Effects; production behavior is unchanged. A development build now also warns when something other than a tab enters a `role="tablist"` strip after it renders.

@cixzhang
