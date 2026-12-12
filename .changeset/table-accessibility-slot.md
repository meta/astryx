---
'@astryxdesign/core': patch
---

[feature] Table: a new `accessibility` prop takes one accessibility module, a plain `{mode, plugin}` object whose mode is `grid` or `treeGrid`. Table picks one module per render: the prop's module, else `null` for the native table, else the first default module a plugin gives, else the native table. The module's plugin runs after every named plugin, column transform included, and only while Table admits it: data mode, a flat row model, no row windowing, no `role` of your own, and an `idKey` that gives every row a unique key, which Table checks privately so row keys and their status do not change. Otherwise, and for a tree grid module until a plugin gives it tree facts, the table stays native. Plugins gain an optional `accessibility` field (a default module, and whether their rows allow multiple selection), and `TableRenderContext` gains `accessibility`, the mode in effect. A change to another mode or runtime remounts the table. In development, Table warns for a malformed module, for plugin defaults of different modes, for a module the caller passes that stays inert in data mode, and for an active module without an accessible name. Tables without a module render as before. The grid and tree grid modules follow separately.

@humbertovirtudes
