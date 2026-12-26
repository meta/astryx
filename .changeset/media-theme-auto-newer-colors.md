---
'@astryxdesign/core': patch
---

[fix] `MediaTheme` with `mode="auto"`, and `Toast`: a surface written in a newer color syntax, such as `oklch()` or `color-mix()`, is measured, so its text takes the side that reads. They measured the page behind the surface before, which could leave dark text on a dark panel or toast.

@muga-k
