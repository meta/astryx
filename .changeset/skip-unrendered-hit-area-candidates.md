---
'@astryxdesign/core': patch
---

[perf] Touch hit-area measurement no longer reads the bounds of a control inside a section that `content-visibility: auto` skips, so measuring a visible control does not lay out that deferred content. One style check per skipped control still runs. Two kinds of control there are still read, and their section is laid out as before: a control that `display: none` hides, on itself or an ancestor, and a control inside an ancestor with `content-visibility: hidden`. A control there that only `visibility: hidden` or `opacity: 0` hides is not read. Controls outside skipped sections are read as before, and browsers without `checkVisibility()` read every control. The pass measures again when a skipped section starts to render.
@sunven
