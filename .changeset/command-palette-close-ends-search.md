---
'@astryxdesign/core': patch
---

[fix] A `CommandPalette` closed while its search still waits for an answer reopens with an empty query and no spinner. Before, the typed query and the spinner stayed until the abandoned request answered, so a reopened palette could show the old query. The answer still never reaches the closed palette. A palette that unmounts also ends the searches that still wait.

@vjeux
