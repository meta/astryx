---
'@astryxdesign/cli': patch
---

[fix] The default `astryx component <Name>` answer (`--detail compact`) for a component documented inside another component's doc takes its Usage section from that component's own examples. Before, the scoped doc it read held no examples, so that answer built a line from required props, or printed no Usage section when the component has none. `--detail brief`, `--detail full` and `--json` are unchanged.

@nynexman4464
