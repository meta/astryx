---
'@astryxdesign/core': patch
---

[feature] Table: `useTableGrid()` turns a flat data table into a grid that people move through with the keyboard. The body rows share one Tab stop; Up and Down move between rows; Home, End and the Page keys jump; the inline-end arrow moves into a row's buttons, links and checkboxes, and the inline-start arrow or Escape moves back to the row. The table's role becomes `grid`, and the controls the grid can reach in the body's data rows (in the light DOM and in open shadow roots) leave the Tab order while the plugin is on; controls in a closed shadow root, and an empty-state message, keep their own. Enter and Space on a row reach the row's own handlers, with no default prevented. The plugin needs an `idKey` that gives every row a unique key. Tables without the plugin are unchanged; without unique keys, and with tree rows, row expansion, grouped rows, row windowing or a `role` of your own, the plugin does nothing and warns in development.

@humbertovirtudes
