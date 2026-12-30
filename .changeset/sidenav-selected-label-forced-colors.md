---
'@astryxdesign/core': patch
---

[fix] SideNavItem: the label of the selected item reads under forced colors in Chromium, on the `Highlight` fill, instead of vanishing into the text backplate. A selected TopNavItem in the mobile drawer gets the same fix when it shows its `label`; `children` that replace the label keep their own forced colors. Only the label opts out of the system colors; icons and an `endContent` Badge keep theirs. Fixes #15715.

@AndreRochaDev
