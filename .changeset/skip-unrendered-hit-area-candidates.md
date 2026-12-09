---
'@astryxdesign/core': patch
---

[perf] Touch hit-area measurement no longer reads the bounds of controls that `content-visibility: auto` skips, unless a control there is also hidden another way, so measuring a visible control does not lay out that deferred content (one style check per skipped control still runs). A skipped section that holds a control hidden another way is still laid out, as before. It measures again when such a section starts to render. Content hidden another way, such as `content-visibility: hidden`, is still measured as before.
@sunven
