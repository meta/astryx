---
'@astryxdesign/core': patch
---

[docs] TextArea's docs say the character counter sits at the bottom end corner, so it follows the reading direction, that screen readers hear the count once when the text enters the last 20% of the limit and once when it passes it, and that `changeAction` does not run when `onChange` calls `preventDefault`, so `astryx component TextArea` and the docsite match what TextArea does.

@cixzhang
