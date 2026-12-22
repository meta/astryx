---
'@astryxdesign/core': patch
---

[fix] Button: when a larger text size makes a label's line height or font size more than 1px taller than its box, keyboard focus now shows the full label in a tooltip, as it does for a label cut at its end. The check reads line height and font size, not the drawn letters, so a label whose letters still fit can show the tooltip, and accents or descenders cut within a line show none.

@cixzhang
