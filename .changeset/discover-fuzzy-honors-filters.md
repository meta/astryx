---
'@astryxdesign/cli': patch
---

[fix] When `astryx discover <search>` finds nothing, it no longer suggests installed components as similar names if `--type` names another kind or `--available` is set. When the search does match, but `--type`, `--installed` or `--available` rules out every match, the error names the filter whose removal brings a match back, or both when only removing both does (`"Chart" is ruled out by --available`), and suggests the search without it, keeping any other filter. Before, `discover Chart --available` answered `"Chart" not found` with the installed Chart as a similar name, and a query with no installed near name said it was not found in any package.

@dante01yoon
