---
'@astryxdesign/core': patch
---

[chore] `@astryxdesign/lab` no longer re-exports `InfoTip`, which moved to Core in 0.7.7. An app that still imports it from Lab imports it from Core instead: `import {InfoTip} from '@astryxdesign/core'`. No change to InfoTip itself.

@thedjpetersen
