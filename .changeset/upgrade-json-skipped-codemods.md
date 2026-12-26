---
'@astryxdesign/cli': patch
---

[fix] `astryx upgrade --json` and `upgrade()` name each integration whose codemods were skipped, with the reason, in an optional `issues` list. The text output now prints the reason too, and no longer says the code is up to date after a skip. What runs and the exit code do not change.

@cixzhang
