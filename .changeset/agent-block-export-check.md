---
'@astryxdesign/cli': patch
---

[docs] Where the project's CLI has `experimental export`, the agent block that `astryx init` and `astryx upgrade --apply` write scopes `doctor --built` to app builds and says that a page shared with `experimental export` needs no doctor run, because the export checks the one file it writes. Agents had run doctor after every export.

@josephfarina
