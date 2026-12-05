---
'@astryxdesign/core': patch
---

[feat] Button and IconButton: a caller's `aria-pressed` now reaches themes. The `button` theme target reflects it as `data-is-pressed` (`true`, `false`, or `mixed`), so a theme can style an icon toggle's on state per variant, for example with a `'variant:ghost+isPressed:true'` entry. No prop is added, and a Button without `aria-pressed` renders no new attribute.

@cixzhang
