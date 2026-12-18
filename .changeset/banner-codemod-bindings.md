---
'@astryxdesign/cli': patch
---

[fix] `astryx upgrade` now checks which component a JSX tag refers to before migrating Banner's `defaultIsExpanded` prop. It follows Core aliases and namespace imports and preserves the prop on unrelated components named `Banner`.

@jonxsong
