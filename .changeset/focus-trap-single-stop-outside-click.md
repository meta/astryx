---
'@astryxdesign/core': patch
---

[fix] `useFocusTrap` no longer pulls focus back in when you click outside after pressing Tab or Shift+Tab on its only tab stop. Before, the press wrapped focus to the control that already had it, and the next outside click was treated as a Tab escape.

@lumpen-mya
