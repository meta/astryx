---
'@astryxdesign/core': patch
---

[perf] Touch hit-area measurement no longer reads the bounds of controls that `content-visibility: auto` skips, so measuring a visible control does not lay out that deferred content (one style check per skipped control still runs); it measures again when such a section starts to render. Content hidden another way, such as `content-visibility: hidden`, is still measured as before.
@sunven
