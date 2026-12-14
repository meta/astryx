---
'@astryxdesign/theme-butter': patch
'@astryxdesign/cli': patch
---

[fix] Butter's field overrides hid its focus and status borders. In the Butter theme, a keyboard-focused text field without a status now shows its focus edge: the border turns the accent color, as in every other theme, where before only a faint inner ring marked it, whether the field was enabled or disabled with a message. A field with an error, warning or success status now draws Butter's own status hue on its border at rest and when focused, where before it drew the plain control edge. Fields with no status look the same at rest.

@cixzhang
