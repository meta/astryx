---
'@astryxdesign/core': patch
---

[fix] TreeList: controls in an enabled row's start and end content, open shadow roots included, are no longer Tab stops of their own. F2 on an enabled row moves focus to the first of those controls, Tab and Shift+Tab move between the row's controls, and Escape or F2 returns to the row, except while an IME composition in a row field takes every key, F2 included; Enter or Space on the row still clicks its first link or button. A control the tree cannot reach (in a closed shadow root, or in a shadow root attached after the content outside it last changed), content in a row's label or description, controls under aria-hidden or inert inside that content, media players with their controls, frames, image-map links, and the controls of a disabled row keep their Tab stops. (#14763)
@imdreamrunner
