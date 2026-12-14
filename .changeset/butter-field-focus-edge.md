---
'@astryxdesign/theme-butter': patch
'@astryxdesign/cli': patch
---

[fix] In the Butter theme, a keyboard-focused text field shows its focus edge again: the field's border turns the accent color, as in every other theme. Before, Butter set each field's border color itself, which also held the border through focus, so only a faint inner ring marked the focused field, whether it was enabled or disabled with a message. Fields at rest look the same: Core already draws them with Butter's control edge.

@cixzhang
