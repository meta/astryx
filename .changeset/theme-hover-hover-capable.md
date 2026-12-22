---
'@astryxdesign/core': patch
'@astryxdesign/theme-butter': patch
'@astryxdesign/theme-gothic': patch
'@astryxdesign/theme-stone': patch
'@astryxdesign/theme-y2k': patch
'@astryxdesign/theme-neutral': patch
'@astryxdesign/cli': patch
---

[fix] A theme's `:hover` styles now apply only where the primary input can hover, the same way a theme's `:active` styles already follow the press model. Where the primary input cannot hover, such as on phones and most tablets, a theme's hover style no longer stays on the last control a finger tapped, and a mouse, trackpad or pen attached to such a device no longer shows theme hover. Where the primary input can hover, theme hover is unchanged. Every theme rule whose key contains `:hover`, such as `:focus-visible:hover`, compiles inside `@media (hover: hover)`. `astryx theme build --family` shares a rule inside the hover query between family members, as it shares other rules. To keep a style on touch screens, put it on the resting style or another state instead of `:hover`.

@rubyycheung
