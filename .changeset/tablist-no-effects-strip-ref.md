---
'@astryxdesign/core': patch
---

[chore] TabList registers its resize observation and its development-only strip check from the strip's ref callback, in place of two Effects; production behavior is unchanged. A development build now also warns when a child puts something other than a tab in a `role="tablist"` strip without a TabList render, for example a child that renders a non-tab on its own or changes its role.

@cixzhang
