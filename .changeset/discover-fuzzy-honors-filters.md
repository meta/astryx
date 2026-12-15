---
'@astryxdesign/cli': patch
---

[fix] When `astryx discover <search>` finds nothing, it no longer suggests installed components as similar names if `--type` names another kind or `--available` is set. When the search does match, but `--type`, `--installed` or `--available` rules out every match, the error names the flag or flags that do (`"Chart" is ruled out by --available`) instead of saying the name is not found in any package, and suggests the search without them, keeping any filter that does not.

@dante01yoon
