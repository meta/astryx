---
'@astryxdesign/core': patch
---

[fix] Button: keyboard focus on a Button with a cut-off label, wrapped in a Tooltip that repeats the label and opens on focus, now opens one tooltip instead of two identical ones. A cut label inside a Tooltip whose content differs from the label, and that is turned off or never opens on focus, now shows its full-label tooltip on keyboard focus.

@cixzhang
