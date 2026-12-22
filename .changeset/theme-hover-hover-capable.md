---
'@astryxdesign/core': patch
---

[fix] A theme's `:hover` styles now apply only where the primary input can hover, the same way a theme's `:active` styles already follow the press model. On a touch screen, a theme's hover style no longer stays on the last control a finger tapped. Mouse, trackpad and pen hover are unchanged. Every theme rule whose key contains `:hover`, such as `:focus-visible:hover`, compiles inside `@media (hover: hover)`. To keep a style on touch screens, put it on the resting style or another state instead of `:hover`.

@rubyycheung
