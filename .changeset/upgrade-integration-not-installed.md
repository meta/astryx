---
'@astryxdesign/cli': patch
---

[fix] `astryx upgrade --integration <package>` now exits 1 with `ERR_INVALID_ARGUMENT` before it changes any file when the package is not installed and the project is not already up to date. Before, the Core codemods rewrote the project first and the run stopped after them, leaving it half upgraded. Install the package, or leave out `--integration`, and run the upgrade again.

@cixzhang
