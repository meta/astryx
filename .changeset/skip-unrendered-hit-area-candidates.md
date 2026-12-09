---
'@astryxdesign/core': patch
---

[perf] Touch hit-area measurement no longer reads the bounds of a control inside a section that `content-visibility: auto` skips, so measuring a visible control does not lay out that deferred content. One style check per skipped control still runs. Inside a section that `content-visibility: auto` skips, a control is still read when the browser's default `checkVisibility()` reports it as not rendered (for example `display: none`), and left out otherwise (for example `visibility: hidden` or `opacity: 0`). A control that is still read lays out its section, as before. Controls outside skipped sections are read as before, and browsers without `checkVisibility()` read every control. The pass measures again when a skipped section starts to render.
@sunven
