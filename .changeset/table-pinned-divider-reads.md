---
'@astryxdesign/core': patch
---

[fix] Table: with pinned columns, the divider sync after each render reads each cell's and row's computed style once. Before, it read up to seven computed styles per pinned cell, many of them the same row again.

@cixzhang @smbecker
