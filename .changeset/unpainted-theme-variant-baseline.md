---
'@astryxdesign/core': patch
---

[fix] A theme-added `StatusDot` variant that the active theme does not paint now draws as the `neutral` dot, and a theme-added `Divider` variant as the `subtle` line, instead of an invisible dot or line. The requested value is still reflected, so a theme rule for it keeps its paint. For a `StatusDot`, a tone whose theme paints only its plate now takes `neutral`'s ink.

@cixzhang
