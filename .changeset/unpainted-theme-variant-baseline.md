---
'@astryxdesign/core': patch
---

[fix] A theme-added `StatusDot` variant that the active theme does not paint now draws as the `neutral` dot, and a theme-added `Divider` variant as the `subtle` line, instead of an invisible dot or line. The requested value is still reflected, so a theme rule for it keeps its paint; for a `Divider`, a theme's background color draws the line, any other paint on the root (a background image, an inset shadow) sits under the line, and a translucent background color draws darker where the line covers the root.

@cixzhang
