---
'@astryxdesign/core': patch
---

[feat] TabList's development-only check that a `role="tablist"` strip holds only tabs now also warns when a child puts something other than a tab in the strip without a TabList render, for example a child that renders a non-tab on its own or changes its role. The check runs from the strip's ref callback, in place of an Effect.

@cixzhang
