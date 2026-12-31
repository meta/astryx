---
'@astryxdesign/cli': patch
---

[fix] `astryx upgrade`: the tree-table codemod now migrates every form of `useTableRowExpansionState` call to code that shows the same rows. It reads `childrenKey` from `getChildren`, or calls `getChildren` for each row when no single property holds the children. It keeps expansion controlled by `expandedKeys` and `setExpandedKeys`. It also migrates a config or a result held in a variable. Before, it always wrote `childrenKey: 'children'`, dropped the expansion state, and could leave a variable that does not exist.
@xkjr
