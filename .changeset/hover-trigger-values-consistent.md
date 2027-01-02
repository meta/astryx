---
'@astryxdesign/core': patch
---

[feat] Tooltip, `useTooltip`, HoverCard and `useHoverCard`: `focusTrigger` and `touchTrigger` now take the same values, `auto`, `always` and `none`. `focusTrigger="none"` replaces `focusTrigger="never"`, and `touchTrigger="always"` replaces `touchTrigger="tap"`, with the same behavior (DEP-0020). The old `never` and `tap`, and `tap` in the `LayerTouchTrigger` type, still work and are marked `@deprecated` in their types; they are removed no earlier than the next minor release. Run `astryx upgrade` to rewrite them.

@cixzhang
