---
'@astryxdesign/cli': patch
---

[feat] `astryx upgrade` rewrites the deprecated hover-layer trigger values (DEP-0020): `focusTrigger="never"` becomes `focusTrigger="none"`, and `touchTrigger="tap"` becomes `touchTrigger="always"`, on Tooltip and HoverCard and in an object literal passed to `useTooltip`, `useHoverCard` or `useTouchTrigger`. It leaves a `TODO(astryx upgrade)` comment on a computed value, a spread, or an options argument it cannot read, where the old value keeps working.

@cixzhang
