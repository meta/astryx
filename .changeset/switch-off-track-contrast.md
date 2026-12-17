---
'@astryxdesign/core': patch
---

[fix] With Core's default theme, an off Switch now stands out from the page: its track uses the control-edge color, which reaches 3:1 against the page and the thumb in light and dark mode. A theme that sets `--color-background-gray` keeps its own off track wherever it sets it: in its tokens, on the `switch` target, in an adaptation, or in `onDark` or `onLight` for a media surface.

@cixzhang
