---
'@astryxdesign/core': patch
---

[feat] TabList's development-only check that a `role="tablist"` strip holds only tabs now also warns when something other than a tab reaches the strip without a TabList render, from a child or other code, and is still there a microtask later, for example a child that renders a non-tab on its own or changes its role. The check runs from the strip's ref callback, in place of an Effect.

@cixzhang
