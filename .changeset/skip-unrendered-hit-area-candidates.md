---
'@astryxdesign/core': patch
---

[perf] Inside a section that `content-visibility: auto` skips, touch hit-area measurement now reads the bounds of a control only when the browser's default `checkVisibility()` reports it as not rendered (for example `display: none`), and leaves out every other control there (for example one that `visibility: hidden` or `opacity: 0` hides). Measuring a visible control no longer lays out deferred content for the controls it leaves out; one style check per skipped control still runs. Reading a control that is still read can lay out its section, as before. Controls outside skipped sections are read as before, and browsers without `checkVisibility()` read every control. The pass measures again when a skipped section starts to render.
@sunven
