---
'@astryxdesign/core': patch
---

[perf] TreeList: a TreeList with no `animatedLayout` handle no longer loads List's layout calls, about 0.2 KB gzip less JavaScript. Lists, and every handle `useAnimatedLayout` makes, are unchanged.

@cixzhang
