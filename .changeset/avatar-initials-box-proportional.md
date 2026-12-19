---
'@astryxdesign/core': patch
---

[fix] `Avatar`: initials are now 40% of the avatar's rendered box instead of 40% of the `size` prop, so a theme that resizes an avatar keeps them in proportion. Default sizes are unchanged. A theme can still set an exact size per tier with an `avatar-fallback` rule.

@HelloOjasMutreja
