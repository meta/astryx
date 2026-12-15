---
'@astryxdesign/cli': patch
---

[docs] Where the project's CLI has `experimental export`, the agent block's share line, the one line that names the command, asks the agent to read `astryx experimental export --help` first and says that a page you only share this way needs no doctor run, because the export checks the file it writes. Agents had run doctor after every export. The doctor line is unchanged, so every other build still gets its doctor run.

@josephfarina
