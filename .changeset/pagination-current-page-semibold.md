---
'@astryxdesign/theme-neutral': patch
'@astryxdesign/cli': patch
---

[feat] Use semibold for the current page in Neutral Pagination

In Neutral and its CLI template, numbered Pagination uses semibold instead of medium for the current page. The existing tint, other variants, and other themes are unchanged. To keep the previous weight in a theme that extends Neutral, set `components['pagination-item'].selected.fontWeight` to `var(--font-weight-medium)`.

@rubyycheung
