---
'@astryxdesign/cli': patch
---

[docs] Where the project's CLI has `experimental export`, the agent block that `astryx init` and `astryx upgrade --apply` write says that a page only shared as one file with `experimental export` needs no doctor run, because the export checks the file it writes. Agents had run doctor after every export. The line still asks for doctor before any other build is delivered.

@josephfarina
