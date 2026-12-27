---
'@astryxdesign/core': patch
---

[fix] DateInput: when an app narrows `min` or `max` under the bottom sheet's month, the heading moves to the nearest month in range with the grid, instead of naming a month the grid no longer shows. DateTimeInput's sheet already did this. Both sheets now keep that month when the range widens again. Before, DateTimeInput's sheet kept it only when the person had moved the month since the sheet opened, and otherwise went back to its opening month.

@cixzhang
