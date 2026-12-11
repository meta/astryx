---
'@astryxdesign/core': patch
---

[feature] Table: a new `accessibility` prop takes one accessibility module, a plain `{mode, plugin}` object whose mode is `grid` or `treeGrid`. Table picks one module per render: the prop's module, else `null` for the native table, else the first default module a plugin gives, else the native table. The module's plugin runs after every named plugin, and only while its runtime admits the table; otherwise the table stays native. Plugins gain an optional `accessibility` field (a default module, and whether their rows allow multiple selection), and `TableRenderContext` gains `accessibility`, the mode in effect. A change to another mode or runtime remounts the table. In development, Table warns for a malformed module, for plugin defaults of different modes, for a module the caller passes that does not apply, and for an active module without an accessible name. Tables without a module render as before, with one fix: a caller's `role={undefined}` no longer removes the role a plugin sets on the table. The grid and tree grid modules follow separately.

@humbertovirtudes
