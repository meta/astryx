---
'@astryxdesign/core': patch
'@astryxdesign/cli': patch
---

[docs] VisuallyHidden's docs and its Live Region block announce a change with `useAnnounce` instead of a hand-written `aria-live` region; VisuallyHidden adds no role or live region of its own. The VisuallyHidden showcase keeps its hidden summary without `aria-live`.

@cixzhang
