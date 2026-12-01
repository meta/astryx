---
'@astryxdesign/cli': patch
---

[chore] Internal: split `readStaticDescriptorValue`, `isIgnoredThemeEntry`, and helpers from `theme-discovery.mjs` into `static-descriptor.mjs` so `icon-set-discovery.mjs` and `icon-definition-discovery.mjs` do not pull `doc-compiler` into their import graph.

@Rajratna-D
