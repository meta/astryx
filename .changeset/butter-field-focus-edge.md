---
'@astryxdesign/theme-butter': patch
'@astryxdesign/cli': patch
---

[fix] Butter's field targets no longer override the border, so its fields show the same focus and status edges as Core. Before, a Butter text field kept the plain control edge when it had keyboard focus and when it had an error, warning or success status, so only a faint inner ring marked most focused fields. Fields with no status look the same at rest.

@cixzhang
