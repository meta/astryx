---
'@astryxdesign/core': patch
---

[perf] List: a List given no `animatedLayout` handle no longer loads its row layout tracker, about 2.6 KB gzip less JavaScript on a page with a List and no handle. The tracker comes with the handle `useAnimatedLayout` makes, so a page that passes that handle to a TreeList, a Collapsible or a Table row expansion and renders no List loads about 1.6–1.8 KB gzip more. Lists that animate behave as before, except that a List given a handle from an older copy of Core changes its rows at once instead of animating them.

@cixzhang
